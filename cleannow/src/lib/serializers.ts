import "server-only";
import type { Prisma } from "@prisma/client";
import type { BookingDTO } from "./dto";
import { estimateEtaMinutes, haversineKm, roundKm } from "./geo";
import { parseOptions } from "./options";

/** Relations chargées pour construire un BookingDTO. */
export const bookingInclude = {
  client: { select: { id: true, fullName: true, phone: true } },
  cleaner: {
    select: {
      id: true,
      fullName: true,
      phone: true,
      cleaner: {
        select: {
          ratingAvg: true,
          completedJobsCount: true,
          verified: true,
          bio: true,
          currentLat: true,
          currentLng: true,
        },
      },
    },
  },
  payment: { select: { status: true, amount: true, mockIntentId: true } },
  review: { select: { rating: true, comment: true } },
} satisfies Prisma.BookingInclude;

export type BookingWithRelations = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;

export function serializeBooking(booking: BookingWithRelations): BookingDTO {
  const profile = booking.cleaner?.cleaner ?? null;
  const cleanerLat = profile?.currentLat ?? null;
  const cleanerLng = profile?.currentLng ?? null;
  const distance =
    cleanerLat !== null && cleanerLng !== null
      ? haversineKm({ lat: cleanerLat, lng: cleanerLng }, { lat: booking.lat, lng: booking.lng })
      : null;

  return {
    id: booking.id,
    status: booking.status,
    address: booking.address,
    lat: booking.lat,
    lng: booking.lng,
    scheduledAt: booking.scheduledAt ? booking.scheduledAt.toISOString() : null,
    durationHours: booking.durationHours,
    options: parseOptions(booking.options),
    totalPrice: booking.totalPrice,
    platformFee: booking.platformFee,
    cleanerPayout: booking.cleanerPayout,
    createdAt: booking.createdAt.toISOString(),
    updatedAt: booking.updatedAt.toISOString(),
    client: booking.client,
    cleaner: booking.cleaner
      ? {
          id: booking.cleaner.id,
          fullName: booking.cleaner.fullName,
          phone: booking.cleaner.phone,
          ratingAvg: profile?.ratingAvg ?? 0,
          completedJobsCount: profile?.completedJobsCount ?? 0,
          verified: profile?.verified ?? false,
          bio: profile?.bio ?? "",
          lat: cleanerLat,
          lng: cleanerLng,
        }
      : null,
    payment: booking.payment,
    review: booking.review,
    cleanerDistanceKm: distance === null ? null : roundKm(distance),
    etaMinutes: distance === null ? null : estimateEtaMinutes(distance),
  };
}

export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}
