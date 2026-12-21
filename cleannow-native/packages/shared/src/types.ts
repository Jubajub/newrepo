import type { BookingEventType, BookingStatus, PaymentStatus, Recurrence, Role } from "./enums";
import type { BookingOptions } from "./pricing";

export interface CleanerProfileDTO {
  id: string;
  userId: string;
  bio: string;
  hourlyRate: number;
  isAvailable: boolean;
  serviceRadiusKm: number;
  currentLat: number | null;
  currentLng: number | null;
  ratingAvg: number;
  ratingCount: number;
  completedJobsCount: number;
  verified: boolean;
}

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  createdAt: string;
  cleanerProfile: CleanerProfileDTO | null;
}

export interface NearbyCleanerDTO {
  userId: string;
  fullName: string;
  bio: string;
  hourlyRate: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobsCount: number;
  verified: boolean;
  lat: number;
  lng: number;
  distanceKm: number;
}

/** Fiche publique d'un prestataire. */
export interface CleanerCardDTO {
  userId: string;
  fullName: string;
  bio: string;
  hourlyRate: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobsCount: number;
  verified: boolean;
  isAvailable: boolean;
}

export interface CleanerPublicDTO extends CleanerCardDTO {
  isFavorite: boolean;
  reviews: ReviewDTO[];
}

export interface BookingPartyDTO {
  id: string;
  fullName: string;
  phone: string;
  ratingAvg: number | null;
  verified: boolean;
  currentLat: number | null;
  currentLng: number | null;
}

export interface PaymentDTO {
  id: string;
  amount: number;
  status: PaymentStatus;
  mockIntentId: string;
  createdAt: string;
}

export interface ReviewDTO {
  id: string;
  bookingId: string;
  authorId: string;
  authorName: string;
  targetId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface BookingEventDTO {
  id: string;
  type: BookingEventType;
  at: string;
}

interface BookingCore {
  id: string;
  address: string;
  lat: number;
  lng: number;
  /** `null` : intervention immédiate. */
  scheduledAt: string | null;
  startsAt: string;
  durationHours: number;
  options: BookingOptions;
  recurrence: Recurrence;
  cleanerPayout: number;
  createdAt: string;
}

/** Ligne de liste : le strict nécessaire pour afficher une carte. */
export interface BookingSummaryDTO extends BookingCore {
  clientId: string;
  cleanerId: string | null;
  clientName: string;
  cleanerName: string | null;
  totalPrice: number;
  status: BookingStatus;
  rating: number | null;
  unreadMessages: number;
}

export interface BookingDTO extends BookingCore {
  clientId: string;
  cleanerId: string | null;
  preferredCleanerId: string | null;
  dispatchedAt: string;
  notes: string;
  totalPrice: number;
  platformFee: number;
  status: BookingStatus;
  updatedAt: string;
  client: BookingPartyDTO;
  cleaner: BookingPartyDTO | null;
  payment: PaymentDTO | null;
  review: ReviewDTO | null;
  timeline: BookingEventDTO[];
}

/**
 * Demande libre vue par un prestataire. Volontairement anonymisée : prénom seul, adresse sans numéro,
 * position floutée, pas de téléphone. Les coordonnées complètes arrivent après l'acceptation.
 */
export interface AvailableBookingDTO extends BookingCore {
  clientFirstName: string;
  distanceKm: number;
  /** Fin de l'exclusivité accordée à ce prestataire, sinon `null`. */
  exclusiveUntil: string | null;
}

export interface MessageDTO {
  id: string;
  bookingId: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
}

export interface PageDTO<T> {
  items: T[];
  nextCursor: string | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: UserDTO;
}

export interface DailyEarningDTO {
  /** Jour local au format AAAA-MM-JJ. */
  date: string;
  amount: number;
  missions: number;
}

export interface CleanerStatsDTO {
  todayEarnings: number;
  totalEarnings: number;
  upcomingEarnings: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobsCount: number;
  /** Les 7 derniers jours, du plus ancien à aujourd'hui. */
  week: DailyEarningDTO[];
  recentReviews: ReviewDTO[];
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: { path: string; message: string }[];
  };
}

/* ---------- Socket.io ---------- */

export interface CleanerLocationPayload {
  bookingId: string;
  cleanerId: string;
  lat: number;
  lng: number;
  at: string;
}

/** Une demande quitte le radar : acceptée par un autre, annulée, expirée ou reprise. */
export interface BookingTakenPayload {
  bookingId: string;
  reason: "accepted" | "cancelled" | "expired";
}

export interface MessagesReadPayload {
  bookingId: string;
  readerId: string;
  readAt: string;
}

export interface TypingPayload {
  bookingId: string;
  userId: string;
}

export interface ServerToClientEvents {
  "booking:new_request": (booking: AvailableBookingDTO) => void;
  "booking:accepted": (booking: BookingDTO) => void;
  "booking:status_changed": (booking: BookingDTO) => void;
  "booking:taken": (payload: BookingTakenPayload) => void;
  "cleaner:location_updated": (payload: CleanerLocationPayload) => void;
  "message:new": (message: MessageDTO) => void;
  "message:read": (payload: MessagesReadPayload) => void;
  "message:typing": (payload: TypingPayload) => void;
}

export interface SocketAck {
  ok: boolean;
  message?: string;
}

export interface ClientToServerEvents {
  "cleaner:update_location": (payload: { bookingId: string; lat: number; lng: number }, ack?: (res: SocketAck) => void) => void;
  "booking:join": (payload: { bookingId: string }, ack?: (res: SocketAck) => void) => void;
  "booking:leave": (payload: { bookingId: string }) => void;
  "message:typing": (payload: { bookingId: string }) => void;
}

export const SOCKET_ROOMS = {
  availableCleaners: "available_cleaners",
  user: (userId: string) => `user:${userId}`,
  booking: (bookingId: string) => `booking:${bookingId}`,
} as const;
