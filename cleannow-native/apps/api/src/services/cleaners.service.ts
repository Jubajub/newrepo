import {
  haversineKm,
  roundKm,
  type AvailabilityInput,
  type AvailableBookingDTO,
  type CleanerProfileDTO,
  type CleanerStatsDTO,
  type NearbyCleanerDTO,
  type NearbyQuery,
} from "@cleannow/shared";
import { prisma } from "../lib/prisma";
import { badRequest, notFound } from "../lib/errors";
import { bookingInclude, toBookingDTO, toCleanerProfileDTO, toReviewDTO } from "../lib/serializers";

export async function findNearby(query: NearbyQuery): Promise<NearbyCleanerDTO[]> {
  // Pré-filtre grossier par boîte englobante (indexable en PostgreSQL), puis tri exact par Haversine.
  const latDelta = query.radiusKm / 111;
  const lngDelta = query.radiusKm / (111 * Math.max(0.1, Math.cos((query.lat * Math.PI) / 180)));
  const profiles = await prisma.cleanerProfile.findMany({
    where: {
      isAvailable: true,
      currentLat: { not: null, gte: query.lat - latDelta, lte: query.lat + latDelta },
      currentLng: { not: null, gte: query.lng - lngDelta, lte: query.lng + lngDelta },
    },
    include: { user: true },
  });
  const origin = { lat: query.lat, lng: query.lng };
  const result: NearbyCleanerDTO[] = [];
  for (const p of profiles) {
    if (p.currentLat === null || p.currentLng === null) continue;
    const distanceKm = haversineKm(origin, { lat: p.currentLat, lng: p.currentLng });
    if (distanceKm > query.radiusKm) continue;
    result.push({
      userId: p.userId,
      fullName: p.user.fullName,
      bio: p.bio,
      hourlyRate: p.hourlyRate,
      ratingAvg: Math.round(p.ratingAvg * 10) / 10,
      completedJobsCount: p.completedJobsCount,
      verified: p.verified,
      lat: p.currentLat,
      lng: p.currentLng,
      distanceKm: roundKm(distanceKm),
    });
  }
  return result.sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function setAvailability(userId: string, input: AvailabilityInput): Promise<CleanerProfileDTO> {
  const profile = await prisma.cleanerProfile.findUnique({ where: { userId } });
  if (!profile) throw notFound("Profil prestataire introuvable.");
  const hasCoords = input.lat !== undefined && input.lng !== undefined;
  if (input.isAvailable && !hasCoords && (profile.currentLat === null || profile.currentLng === null)) {
    throw badRequest("Activez la localisation pour passer en ligne.");
  }
  const updated = await prisma.cleanerProfile.update({
    where: { userId },
    data: {
      isAvailable: input.isAvailable,
      ...(hasCoords ? { currentLat: input.lat, currentLng: input.lng } : {}),
    },
  });
  return toCleanerProfileDTO(updated);
}

export async function updateLocation(userId: string, lat: number, lng: number): Promise<void> {
  await prisma.cleanerProfile.update({ where: { userId }, data: { currentLat: lat, currentLng: lng } });
}

export async function listAvailableBookings(
  userId: string,
  coords: { lat?: number; lng?: number },
): Promise<AvailableBookingDTO[]> {
  const profile = await prisma.cleanerProfile.findUnique({ where: { userId } });
  if (!profile) throw notFound("Profil prestataire introuvable.");
  const lat = coords.lat ?? profile.currentLat;
  const lng = coords.lng ?? profile.currentLng;
  const bookings = await prisma.booking.findMany({
    where: { status: "PENDING", cleanerId: null },
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const withDistance = bookings.map((b) => ({
    ...toBookingDTO(b),
    distanceKm:
      lat !== null && lng !== null ? roundKm(haversineKm({ lat, lng }, { lat: b.lat, lng: b.lng })) : null,
  }));
  return withDistance.sort((a, b) => (a.distanceKm ?? Number.MAX_VALUE) - (b.distanceKm ?? Number.MAX_VALUE));
}

export async function getStats(userId: string): Promise<CleanerStatsDTO> {
  const profile = await prisma.cleanerProfile.findUnique({ where: { userId } });
  if (!profile) throw notFound("Profil prestataire introuvable.");
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [today, total, history, reviews] = await Promise.all([
    prisma.booking.aggregate({
      where: { cleanerId: userId, status: "COMPLETED", updatedAt: { gte: startOfDay } },
      _sum: { cleanerPayout: true },
    }),
    prisma.booking.aggregate({ where: { cleanerId: userId, status: "COMPLETED" }, _sum: { cleanerPayout: true } }),
    prisma.booking.findMany({
      where: { cleanerId: userId, status: { in: ["COMPLETED", "CANCELLED"] } },
      include: bookingInclude,
      orderBy: { updatedAt: "desc" },
      take: 50,
    }),
    prisma.review.findMany({
      where: { targetId: userId },
      include: { author: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  return {
    todayEarnings: Math.round((today._sum.cleanerPayout ?? 0) * 100) / 100,
    totalEarnings: Math.round((total._sum.cleanerPayout ?? 0) * 100) / 100,
    ratingAvg: Math.round(profile.ratingAvg * 10) / 10,
    completedJobsCount: profile.completedJobsCount,
    history: history.map(toBookingDTO),
    recentReviews: reviews.map(toReviewDTO),
  };
}
