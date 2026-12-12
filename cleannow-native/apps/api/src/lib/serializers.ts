import type { Booking, CleanerProfile, Payment, Review, User } from "@prisma/client";
import {
  bookingOptionsSchema,
  DEFAULT_BOOKING_OPTIONS,
  type BookingDTO,
  type BookingOptions,
  type BookingPartyDTO,
  type CleanerProfileDTO,
  type PaymentDTO,
  type ReviewDTO,
  type UserDTO,
} from "@cleannow/shared";

export const bookingInclude = {
  client: { include: { cleanerProfile: true } },
  cleaner: { include: { cleanerProfile: true } },
  payment: true,
  review: { include: { author: true } },
} as const;

export type UserWithProfile = User & { cleanerProfile: CleanerProfile | null };
export type BookingWithRelations = Booking & {
  client: UserWithProfile;
  cleaner: UserWithProfile | null;
  payment: Payment | null;
  review: (Review & { author: User }) | null;
};

export function toCleanerProfileDTO(p: CleanerProfile): CleanerProfileDTO {
  return {
    id: p.id,
    userId: p.userId,
    bio: p.bio,
    hourlyRate: p.hourlyRate,
    isAvailable: p.isAvailable,
    currentLat: p.currentLat,
    currentLng: p.currentLng,
    ratingAvg: Math.round(p.ratingAvg * 10) / 10,
    completedJobsCount: p.completedJobsCount,
    verified: p.verified,
  };
}

export function toUserDTO(u: UserWithProfile): UserDTO {
  return {
    id: u.id,
    email: u.email,
    fullName: u.fullName,
    phone: u.phone,
    role: u.role,
    createdAt: u.createdAt.toISOString(),
    cleanerProfile: u.cleanerProfile ? toCleanerProfileDTO(u.cleanerProfile) : null,
  };
}

function toPartyDTO(u: UserWithProfile): BookingPartyDTO {
  const p = u.cleanerProfile;
  return {
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    ratingAvg: p ? Math.round(p.ratingAvg * 10) / 10 : null,
    verified: p?.verified ?? false,
    currentLat: p?.currentLat ?? null,
    currentLng: p?.currentLng ?? null,
  };
}

export function toPaymentDTO(p: Payment): PaymentDTO {
  return {
    id: p.id,
    amount: p.amount,
    status: p.status,
    mockIntentId: p.mockIntentId,
    createdAt: p.createdAt.toISOString(),
  };
}

export function toReviewDTO(r: Review & { author: User }): ReviewDTO {
  return {
    id: r.id,
    bookingId: r.bookingId,
    authorId: r.authorId,
    authorName: r.author.fullName,
    targetId: r.targetId,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
  };
}

export function parseOptions(json: string): BookingOptions {
  try {
    const parsed = bookingOptionsSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : DEFAULT_BOOKING_OPTIONS;
  } catch {
    return DEFAULT_BOOKING_OPTIONS;
  }
}

export function toBookingDTO(b: BookingWithRelations): BookingDTO {
  return {
    id: b.id,
    clientId: b.clientId,
    cleanerId: b.cleanerId,
    address: b.address,
    lat: b.lat,
    lng: b.lng,
    scheduledAt: b.scheduledAt ? b.scheduledAt.toISOString() : null,
    durationHours: b.durationHours,
    options: parseOptions(b.optionsJson),
    totalPrice: b.totalPrice,
    platformFee: b.platformFee,
    cleanerPayout: b.cleanerPayout,
    status: b.status,
    createdAt: b.createdAt.toISOString(),
    updatedAt: b.updatedAt.toISOString(),
    client: toPartyDTO(b.client),
    cleaner: b.cleaner ? toPartyDTO(b.cleaner) : null,
    payment: b.payment ? toPaymentDTO(b.payment) : null,
    review: b.review ? toReviewDTO(b.review) : null,
  };
}
