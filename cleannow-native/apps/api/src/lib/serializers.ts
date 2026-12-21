import type { Prisma } from "@prisma/client";
import {
  blurLatLng,
  bookingOptionsSchema,
  DEFAULT_BOOKING_OPTIONS,
  maskAddress,
  type AvailableBookingDTO,
  type BookingDTO,
  type BookingOptions,
  type BookingPartyDTO,
  type BookingSummaryDTO,
  type CleanerProfileDTO,
  type LatLng,
  type MessageDTO,
  type ReviewDTO,
  type UserDTO,
} from "@cleannow/shared";

/* Chaque lecture ne charge que les colonnes réellement renvoyées : jamais de passwordHash en mémoire hors connexion. */

const partySelect = {
  id: true,
  fullName: true,
  phone: true,
  cleanerProfile: { select: { ratingAvg: true, verified: true, currentLat: true, currentLng: true } },
} satisfies Prisma.UserSelect;

export const reviewSelect = {
  id: true,
  bookingId: true,
  authorId: true,
  targetId: true,
  rating: true,
  comment: true,
  createdAt: true,
  author: { select: { fullName: true } },
} satisfies Prisma.ReviewSelect;

export const userSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  createdAt: true,
  cleanerProfile: true,
} satisfies Prisma.UserSelect;

const coreSelect = {
  id: true,
  address: true,
  lat: true,
  lng: true,
  scheduledAt: true,
  startsAt: true,
  durationHours: true,
  optionsJson: true,
  recurrence: true,
  cleanerPayout: true,
  createdAt: true,
} satisfies Prisma.BookingSelect;

export const summarySelect = {
  ...coreSelect,
  clientId: true,
  cleanerId: true,
  totalPrice: true,
  status: true,
  client: { select: { fullName: true } },
  cleaner: { select: { fullName: true } },
  review: { select: { rating: true } },
} satisfies Prisma.BookingSelect;

export const requestSelect = {
  ...coreSelect,
  clientId: true,
  endsAt: true,
  preferredCleanerId: true,
  dispatchedAt: true,
  client: { select: { fullName: true } },
} satisfies Prisma.BookingSelect;

export const bookingSelect = {
  ...coreSelect,
  clientId: true,
  cleanerId: true,
  preferredCleanerId: true,
  dispatchedAt: true,
  notes: true,
  totalPrice: true,
  platformFee: true,
  status: true,
  updatedAt: true,
  client: { select: partySelect },
  cleaner: { select: partySelect },
  payment: { select: { id: true, amount: true, status: true, mockIntentId: true, createdAt: true } },
  review: { select: reviewSelect },
  events: { select: { id: true, type: true, createdAt: true }, orderBy: { createdAt: "asc" } },
} satisfies Prisma.BookingSelect;

type CoreRow = Prisma.BookingGetPayload<{ select: typeof coreSelect }>;
export type SummaryRow = Prisma.BookingGetPayload<{ select: typeof summarySelect }>;
export type RequestRow = Prisma.BookingGetPayload<{ select: typeof requestSelect }>;
export type BookingRow = Prisma.BookingGetPayload<{ select: typeof bookingSelect }>;
export type UserRow = Prisma.UserGetPayload<{ select: typeof userSelect }>;
type PartyRow = Prisma.UserGetPayload<{ select: typeof partySelect }>;
type ProfileRow = NonNullable<UserRow["cleanerProfile"]>;
type ReviewRow = Prisma.ReviewGetPayload<{ select: typeof reviewSelect }>;

export const roundRating = (value: number): number => Math.round(value * 10) / 10;
export const roundCents = (value: number): number => Math.round(value * 100) / 100;

export function toCleanerProfileDTO(p: ProfileRow): CleanerProfileDTO {
  return {
    id: p.id,
    userId: p.userId,
    bio: p.bio,
    hourlyRate: p.hourlyRate,
    isAvailable: p.isAvailable,
    serviceRadiusKm: p.serviceRadiusKm,
    currentLat: p.currentLat,
    currentLng: p.currentLng,
    ratingAvg: roundRating(p.ratingAvg),
    ratingCount: p.ratingCount,
    completedJobsCount: p.completedJobsCount,
    verified: p.verified,
  };
}

export function toUserDTO(u: UserRow): UserDTO {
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

function toPartyDTO(u: PartyRow, livePosition?: LatLng): BookingPartyDTO {
  const p = u.cleanerProfile;
  return {
    id: u.id,
    fullName: u.fullName,
    phone: u.phone,
    ratingAvg: p ? roundRating(p.ratingAvg) : null,
    verified: p?.verified ?? false,
    currentLat: livePosition?.lat ?? p?.currentLat ?? null,
    currentLng: livePosition?.lng ?? p?.currentLng ?? null,
  };
}

export function toReviewDTO(r: ReviewRow): ReviewDTO {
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

export function toMessageDTO(m: {
  id: string;
  bookingId: string;
  senderId: string;
  body: string;
  createdAt: Date;
  readAt: Date | null;
}): MessageDTO {
  return { ...m, createdAt: m.createdAt.toISOString(), readAt: m.readAt?.toISOString() ?? null };
}

export function parseOptions(json: string): BookingOptions {
  try {
    const parsed = bookingOptionsSchema.safeParse(JSON.parse(json));
    return parsed.success ? parsed.data : DEFAULT_BOOKING_OPTIONS;
  } catch {
    return DEFAULT_BOOKING_OPTIONS;
  }
}

function toCore(b: CoreRow) {
  return {
    id: b.id,
    address: b.address,
    lat: b.lat,
    lng: b.lng,
    scheduledAt: b.scheduledAt?.toISOString() ?? null,
    startsAt: b.startsAt.toISOString(),
    durationHours: b.durationHours,
    options: parseOptions(b.optionsJson),
    recurrence: b.recurrence,
    cleanerPayout: b.cleanerPayout,
    createdAt: b.createdAt.toISOString(),
  };
}

export function toSummaryDTO(b: SummaryRow, unreadMessages: number): BookingSummaryDTO {
  return {
    ...toCore(b),
    clientId: b.clientId,
    cleanerId: b.cleanerId,
    clientName: b.client.fullName,
    cleanerName: b.cleaner?.fullName ?? null,
    totalPrice: b.totalPrice,
    status: b.status,
    rating: b.review?.rating ?? null,
    unreadMessages,
  };
}

export function toBookingDTO(b: BookingRow, livePosition?: LatLng): BookingDTO {
  return {
    ...toCore(b),
    clientId: b.clientId,
    cleanerId: b.cleanerId,
    preferredCleanerId: b.preferredCleanerId,
    dispatchedAt: b.dispatchedAt.toISOString(),
    notes: b.notes,
    totalPrice: b.totalPrice,
    platformFee: b.platformFee,
    status: b.status,
    updatedAt: b.updatedAt.toISOString(),
    client: toPartyDTO(b.client),
    cleaner: b.cleaner ? toPartyDTO(b.cleaner, livePosition) : null,
    payment: b.payment ? { ...b.payment, createdAt: b.payment.createdAt.toISOString() } : null,
    review: b.review ? toReviewDTO(b.review) : null,
    timeline: b.events.map((e) => ({ id: e.id, type: e.type, at: e.createdAt.toISOString() })),
  };
}

export function toAvailableDTO(b: RequestRow, distanceKm: number, exclusiveUntil: number | null): AvailableBookingDTO {
  return {
    ...toCore(b),
    ...blurLatLng(b),
    address: maskAddress(b.address),
    clientFirstName: b.client.fullName.split(" ")[0] ?? "",
    distanceKm,
    exclusiveUntil: exclusiveUntil === null ? null : new Date(exclusiveUntil).toISOString(),
  };
}
