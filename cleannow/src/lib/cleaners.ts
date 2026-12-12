import "server-only";
import { prisma } from "./prisma";
import { ApiError } from "./http";
import { CLEANER_ACTIVE_STATUSES } from "./booking-state";
import { DEMO_CITY, estimateEtaMinutes, FEED_RADIUS_KM, haversineKm, NEARBY_RADIUS_KM, randomPointAround, roundKm, type LatLng } from "./geo";
import { parseOptions } from "./options";
import { bookingInclude, firstName, serializeBooking } from "./serializers";
import type { CleanerProfileDTO, DashboardDTO, FeedItemDTO, NearbyCleanerDTO } from "./dto";
import type { SessionUser } from "./auth";

async function getProfileOrThrow(userId: string) {
  const profile = await prisma.cleanerProfile.findUnique({ where: { userId } });
  if (!profile) throw new ApiError(404, "Profil prestataire introuvable.");
  return profile;
}

function toProfileDTO(profile: Awaited<ReturnType<typeof getProfileOrThrow>>): CleanerProfileDTO {
  return {
    isAvailable: profile.isAvailable,
    lat: profile.currentLat,
    lng: profile.currentLng,
    ratingAvg: profile.ratingAvg,
    completedJobsCount: profile.completedJobsCount,
    verified: profile.verified,
    hourlyRate: profile.hourlyRate,
    bio: profile.bio,
  };
}

/** Passe en ligne / hors ligne. En ligne sans coordonnées : position GPS simulée. */
export async function setAvailability(
  user: SessionUser,
  input: { isAvailable: boolean; lat?: number; lng?: number },
): Promise<CleanerProfileDTO> {
  const profile = await getProfileOrThrow(user.id);
  if (!input.isAvailable) {
    const busy = await prisma.booking.count({
      where: { cleanerId: user.id, status: { in: [...CLEANER_ACTIVE_STATUSES] } },
    });
    if (busy > 0) throw new ApiError(409, "Impossible de passer hors ligne pendant une mission.");
  }
  let position: LatLng | null =
    input.lat !== undefined && input.lng !== undefined ? { lat: input.lat, lng: input.lng } : null;
  if (input.isAvailable && !position) {
    position =
      profile.currentLat !== null && profile.currentLng !== null
        ? { lat: profile.currentLat, lng: profile.currentLng }
        : randomPointAround(DEMO_CITY, 3);
  }
  const updated = await prisma.cleanerProfile.update({
    where: { userId: user.id },
    data: {
      isAvailable: input.isAvailable,
      ...(position ? { currentLat: position.lat, currentLng: position.lng } : {}),
    },
  });
  return toProfileDTO(updated);
}

export async function updateLocation(user: SessionUser, position: LatLng): Promise<CleanerProfileDTO> {
  await getProfileOrThrow(user.id);
  const updated = await prisma.cleanerProfile.update({
    where: { userId: user.id },
    data: { currentLat: position.lat, currentLng: position.lng },
  });
  return toProfileDTO(updated);
}

/** Demandes PENDING proches, triées par distance (Haversine côté serveur). */
export async function getFeed(user: SessionUser): Promise<{ online: boolean; items: FeedItemDTO[] }> {
  const profile = await getProfileOrThrow(user.id);
  if (!profile.isAvailable || profile.currentLat === null || profile.currentLng === null) {
    return { online: false, items: [] };
  }
  const origin: LatLng = { lat: profile.currentLat, lng: profile.currentLng };
  const pending = await prisma.booking.findMany({
    where: { status: "PENDING", cleanerId: null },
    include: { client: { select: { fullName: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  const items = pending
    .map((b): FeedItemDTO => {
      const distance = haversineKm(origin, { lat: b.lat, lng: b.lng });
      return {
        id: b.id,
        address: b.address,
        lat: b.lat,
        lng: b.lng,
        distanceKm: roundKm(distance),
        etaMinutes: estimateEtaMinutes(distance),
        durationHours: b.durationHours,
        options: parseOptions(b.options),
        scheduledAt: b.scheduledAt ? b.scheduledAt.toISOString() : null,
        cleanerPayout: b.cleanerPayout,
        clientFirstName: firstName(b.client.fullName),
        createdAt: b.createdAt.toISOString(),
      };
    })
    .filter((item) => item.distanceKm <= FEED_RADIUS_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm);
  return { online: true, items };
}

/** Prestataires disponibles autour d'un point (vue carte client). */
export async function getNearbyCleaners(center: LatLng): Promise<NearbyCleanerDTO[]> {
  const profiles = await prisma.cleanerProfile.findMany({
    where: { isAvailable: true, currentLat: { not: null }, currentLng: { not: null } },
    include: { user: { select: { id: true, fullName: true } } },
  });
  const busyRows = await prisma.booking.findMany({
    where: { status: { in: [...CLEANER_ACTIVE_STATUSES] }, cleanerId: { not: null } },
    select: { cleanerId: true },
    distinct: ["cleanerId"],
  });
  const busyIds = new Set(busyRows.map((row) => row.cleanerId));
  const result: NearbyCleanerDTO[] = [];
  for (const p of profiles) {
    if (p.currentLat === null || p.currentLng === null) continue;
    if (busyIds.has(p.userId)) continue;
    const distance = haversineKm(center, { lat: p.currentLat, lng: p.currentLng });
    if (distance > NEARBY_RADIUS_KM) continue;
    result.push({
      id: p.user.id,
      firstName: firstName(p.user.fullName),
      lat: p.currentLat,
      lng: p.currentLng,
      ratingAvg: p.ratingAvg,
      distanceKm: roundKm(distance),
      verified: p.verified,
    });
  }
  return result.sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function getDashboard(user: SessionUser): Promise<DashboardDTO> {
  const profile = await getProfileOrThrow(user.id);
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [total, today, active, history] = await Promise.all([
    prisma.booking.aggregate({
      where: { cleanerId: user.id, status: "COMPLETED" },
      _sum: { cleanerPayout: true },
    }),
    prisma.booking.aggregate({
      where: { cleanerId: user.id, status: "COMPLETED", updatedAt: { gte: startOfDay } },
      _sum: { cleanerPayout: true },
      _count: { _all: true },
    }),
    prisma.booking.findFirst({
      where: { cleanerId: user.id, status: { in: [...CLEANER_ACTIVE_STATUSES] } },
      include: bookingInclude,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.booking.findMany({
      where: { cleanerId: user.id, status: { in: ["COMPLETED", "CANCELLED"] } },
      include: bookingInclude,
      orderBy: { updatedAt: "desc" },
      take: 30,
    }),
  ]);

  return {
    profile: toProfileDTO(profile),
    earningsToday: Math.round((today._sum.cleanerPayout ?? 0) * 100) / 100,
    earningsTotal: Math.round((total._sum.cleanerPayout ?? 0) * 100) / 100,
    jobsToday: today._count._all,
    activeBooking: active ? serializeBooking(active) : null,
    history: history.map(serializeBooking),
  };
}
