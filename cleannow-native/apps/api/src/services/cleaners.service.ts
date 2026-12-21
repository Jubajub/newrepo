import type {
  AvailabilityInput,
  AvailableBookingDTO,
  CleanerCardDTO,
  CleanerProfileDTO,
  CleanerPublicDTO,
  CleanerStatsDTO,
  DailyEarningDTO,
  NearbyCleanerDTO,
  NearbyQuery,
} from "@cleannow/shared";
import { ASSIGNED_STATUSES } from "@cleannow/shared";
import { badRequest, notFound } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { reviewSelect, roundCents, roundRating, toCleanerProfileDTO, toReviewDTO } from "../lib/serializers";
import { hub } from "../realtime/hub";
import { presence } from "../realtime/presence";
import { listRequestsFor } from "./dispatch.service";

const NEARBY_LIMIT = 40;

/** Répondu depuis l'index en mémoire, sans requête SQL. */
export function findNearby(query: NearbyQuery): NearbyCleanerDTO[] {
  return presence.nearby({ lat: query.lat, lng: query.lng }, query.radiusKm, NEARBY_LIMIT);
}

const cardSelect = {
  id: true,
  fullName: true,
  cleanerProfile: {
    select: { bio: true, hourlyRate: true, ratingAvg: true, ratingCount: true, completedJobsCount: true, verified: true, isAvailable: true },
  },
} as const;

type CardRow = {
  id: string;
  fullName: string;
  cleanerProfile: Omit<CleanerCardDTO, "userId" | "fullName"> | null;
};

function toCard(row: CardRow): CleanerCardDTO | null {
  const p = row.cleanerProfile;
  return p ? { userId: row.id, fullName: row.fullName, ...p, ratingAvg: roundRating(p.ratingAvg) } : null;
}

export async function getPublicProfile(viewerId: string, cleanerId: string): Promise<CleanerPublicDTO> {
  const [row, favorite, reviews] = await Promise.all([
    prisma.user.findUnique({ where: { id: cleanerId }, select: cardSelect }),
    prisma.favorite.findUnique({ where: { clientId_cleanerId: { clientId: viewerId, cleanerId } }, select: { cleanerId: true } }),
    prisma.review.findMany({ where: { targetId: cleanerId }, select: reviewSelect, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const card = row ? toCard(row) : null;
  if (!card) throw notFound("Prestataire introuvable.");
  return { ...card, isFavorite: favorite !== null, reviews: reviews.map(toReviewDTO) };
}

/* ---------- Favoris ---------- */

export async function listFavorites(clientId: string): Promise<CleanerCardDTO[]> {
  const rows = await prisma.favorite.findMany({
    where: { clientId },
    select: { cleaner: { select: cardSelect } },
    orderBy: { createdAt: "desc" },
  });
  return rows.flatMap((r) => toCard(r.cleaner) ?? []);
}

export async function addFavorite(clientId: string, cleanerId: string): Promise<void> {
  const cleaner = await prisma.cleanerProfile.findUnique({ where: { userId: cleanerId }, select: { id: true } });
  if (!cleaner) throw notFound("Prestataire introuvable.");
  await prisma.favorite.upsert({
    where: { clientId_cleanerId: { clientId, cleanerId } },
    create: { clientId, cleanerId },
    update: {},
    select: { cleanerId: true },
  });
}

export async function removeFavorite(clientId: string, cleanerId: string): Promise<void> {
  await prisma.favorite.deleteMany({ where: { clientId, cleanerId } });
}

/* ---------- Espace prestataire ---------- */

export async function setAvailability(userId: string, input: AvailabilityInput): Promise<CleanerProfileDTO> {
  const profile = await prisma.cleanerProfile.findUnique({ where: { userId }, select: { currentLat: true, currentLng: true } });
  if (!profile) throw notFound("Profil prestataire introuvable.");
  const point = input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : null;
  if (input.isAvailable && !point && (profile.currentLat === null || profile.currentLng === null)) {
    throw badRequest("Activez la localisation pour passer en ligne.");
  }
  const updated = await prisma.cleanerProfile.update({
    where: { userId },
    data: {
      isAvailable: input.isAvailable,
      ...(input.serviceRadiusKm !== undefined ? { serviceRadiusKm: input.serviceRadiusKm } : {}),
      ...(point ? { currentLat: point.lat, currentLng: point.lng } : {}),
    },
  });
  if (point) presence.move(userId, point);
  await presence.refresh(userId);
  hub.syncAvailability(userId, updated.isAvailable);
  return toCleanerProfileDTO(updated);
}

export async function listAvailableBookings(userId: string, coords: { lat?: number; lng?: number }): Promise<AvailableBookingDTO[]> {
  const live = presence.position(userId);
  // En ligne, tout est déjà en mémoire ; la base n'est lue que pour un prestataire hors ligne.
  const online = presence.get(userId);
  const offline = online
    ? null
    : await prisma.cleanerProfile.findUnique({ where: { userId }, select: { currentLat: true, currentLng: true, serviceRadiusKm: true } });
  if (!online && !offline) throw notFound("Profil prestataire introuvable.");
  const lat = coords.lat ?? online?.lat ?? live?.lat ?? offline?.currentLat ?? null;
  const lng = coords.lng ?? online?.lng ?? live?.lng ?? offline?.currentLng ?? null;
  const serviceRadiusKm = online?.serviceRadiusKm ?? offline?.serviceRadiusKm ?? 0;
  if (lat === null || lng === null) return [];
  return listRequestsFor(userId, { lat, lng }, serviceRadiusKm);
}

function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export async function getStats(userId: string): Promise<CleanerStatsDTO> {
  const weekStart = new Date();
  weekStart.setHours(0, 0, 0, 0);
  weekStart.setDate(weekStart.getDate() - 6);

  const [profile, recent, total, upcoming, reviews] = await Promise.all([
    prisma.cleanerProfile.findUnique({ where: { userId }, select: { ratingAvg: true, ratingCount: true, completedJobsCount: true } }),
    prisma.booking.findMany({ where: { cleanerId: userId, completedAt: { gte: weekStart } }, select: { completedAt: true, cleanerPayout: true } }),
    prisma.booking.aggregate({ where: { cleanerId: userId, status: "COMPLETED" }, _sum: { cleanerPayout: true } }),
    prisma.booking.aggregate({ where: { cleanerId: userId, status: { in: [...ASSIGNED_STATUSES] } }, _sum: { cleanerPayout: true } }),
    prisma.review.findMany({ where: { targetId: userId }, select: reviewSelect, orderBy: { createdAt: "desc" }, take: 10 }),
  ]);
  if (!profile) throw notFound("Profil prestataire introuvable.");

  const week: DailyEarningDTO[] = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(weekStart);
    day.setDate(day.getDate() + i);
    return { date: localDay(day), amount: 0, missions: 0 };
  });
  const byDay = new Map(week.map((d) => [d.date, d]));
  for (const b of recent) {
    const day = b.completedAt ? byDay.get(localDay(b.completedAt)) : undefined;
    if (!day) continue;
    day.amount = roundCents(day.amount + b.cleanerPayout);
    day.missions += 1;
  }
  return {
    todayEarnings: week.at(-1)?.amount ?? 0,
    totalEarnings: roundCents(total._sum.cleanerPayout ?? 0),
    upcomingEarnings: roundCents(upcoming._sum.cleanerPayout ?? 0),
    ratingAvg: roundRating(profile.ratingAvg),
    ratingCount: profile.ratingCount,
    completedJobsCount: profile.completedJobsCount,
    week,
    recentReviews: reviews.map(toReviewDTO),
  };
}
