import type { BookingStatus, PaymentStatus, Role } from "./enums";
import type { BookingOptions } from "./pricing";

export interface UserDTO {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
  createdAt: string;
  cleanerProfile: CleanerProfileDTO | null;
}

export interface CleanerProfileDTO {
  id: string;
  userId: string;
  bio: string;
  hourlyRate: number;
  isAvailable: boolean;
  currentLat: number | null;
  currentLng: number | null;
  ratingAvg: number;
  completedJobsCount: number;
  verified: boolean;
}

export interface NearbyCleanerDTO {
  userId: string;
  fullName: string;
  bio: string;
  hourlyRate: number;
  ratingAvg: number;
  completedJobsCount: number;
  verified: boolean;
  lat: number;
  lng: number;
  distanceKm: number;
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

export interface BookingDTO {
  id: string;
  clientId: string;
  cleanerId: string | null;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: string | null;
  durationHours: number;
  options: BookingOptions;
  totalPrice: number;
  platformFee: number;
  cleanerPayout: number;
  status: BookingStatus;
  createdAt: string;
  updatedAt: string;
  client: BookingPartyDTO;
  cleaner: BookingPartyDTO | null;
  payment: PaymentDTO | null;
  review: ReviewDTO | null;
}

/** Mission vue depuis le radar d'un prestataire. */
export interface AvailableBookingDTO extends BookingDTO {
  distanceKm: number | null;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends AuthTokens {
  user: UserDTO;
}

export interface CleanerStatsDTO {
  todayEarnings: number;
  totalEarnings: number;
  ratingAvg: number;
  completedJobsCount: number;
  history: BookingDTO[];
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

export interface BookingTakenPayload {
  bookingId: string;
  cleanerId: string;
}

export interface ServerToClientEvents {
  "booking:new_request": (booking: AvailableBookingDTO) => void;
  "booking:accepted": (booking: BookingDTO) => void;
  "booking:status_changed": (booking: BookingDTO) => void;
  "booking:taken": (payload: BookingTakenPayload) => void;
  "cleaner:location_updated": (payload: CleanerLocationPayload) => void;
  "socket:error": (payload: { message: string }) => void;
}

export interface SocketAck {
  ok: boolean;
  message?: string;
}

export interface ClientToServerEvents {
  "cleaner:update_location": (
    payload: { bookingId: string; lat: number; lng: number },
    ack?: (res: SocketAck) => void,
  ) => void;
  "booking:join": (payload: { bookingId: string }, ack?: (res: SocketAck) => void) => void;
  "booking:leave": (payload: { bookingId: string }) => void;
}

export const SOCKET_ROOMS = {
  availableCleaners: "available_cleaners",
  user: (userId: string) => `user:${userId}`,
  booking: (bookingId: string) => `booking:${bookingId}`,
} as const;
