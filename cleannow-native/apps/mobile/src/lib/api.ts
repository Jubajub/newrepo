import type {
  AuthResponse,
  AvailabilityInput,
  AvailableBookingDTO,
  BookingDTO,
  BookingStatus,
  CleanerProfileDTO,
  CleanerStatsDTO,
  CreateBookingInput,
  CreateReviewInput,
  DemoAccountKey,
  LoginInput,
  NearbyCleanerDTO,
  RegisterInput,
  ReviewDTO,
  UserDTO,
} from "@cleannow/shared";
import { apiRequest } from "./http";

export const api = {
  login: (input: LoginInput) => apiRequest<AuthResponse>("/api/auth/login", { method: "POST", body: input, auth: false }),
  register: (input: RegisterInput) =>
    apiRequest<AuthResponse>("/api/auth/register", { method: "POST", body: input, auth: false }),
  demoLogin: (account: DemoAccountKey) =>
    apiRequest<AuthResponse>("/api/auth/demo-login", { method: "POST", body: { account }, auth: false }),
  me: () => apiRequest<UserDTO>("/api/auth/me"),

  nearbyCleaners: (lat: number, lng: number, radiusKm = 15) =>
    apiRequest<NearbyCleanerDTO[]>(`/api/cleaners/nearby?lat=${lat}&lng=${lng}&radiusKm=${radiusKm}`),

  setAvailability: (input: AvailabilityInput) =>
    apiRequest<CleanerProfileDTO>("/api/cleaner/availability", { method: "PATCH", body: input }),
  availableBookings: (coords: { lat: number; lng: number } | null) =>
    apiRequest<AvailableBookingDTO[]>(
      "/api/cleaner/available-bookings" + (coords ? `?lat=${coords.lat}&lng=${coords.lng}` : ""),
    ),
  cleanerStats: () => apiRequest<CleanerStatsDTO>("/api/cleaner/stats"),

  createBooking: (input: CreateBookingInput) =>
    apiRequest<BookingDTO>("/api/bookings", { method: "POST", body: input }),
  bookings: () => apiRequest<BookingDTO[]>("/api/bookings"),
  booking: (id: string) => apiRequest<BookingDTO>(`/api/bookings/${encodeURIComponent(id)}`),
  acceptBooking: (id: string) =>
    apiRequest<BookingDTO>(`/api/bookings/${encodeURIComponent(id)}/accept`, { method: "POST" }),
  updateBookingStatus: (id: string, status: BookingStatus) =>
    apiRequest<BookingDTO>(`/api/bookings/${encodeURIComponent(id)}/status`, { method: "PATCH", body: { status } }),

  createReview: (input: CreateReviewInput) => apiRequest<ReviewDTO>("/api/reviews", { method: "POST", body: input }),
};

export const queryKeys = {
  me: ["me"] as const,
  bookings: ["bookings"] as const,
  booking: (id: string) => ["booking", id] as const,
  nearby: (lat: number, lng: number) => ["nearby", lat.toFixed(3), lng.toFixed(3)] as const,
  availableBookings: ["available-bookings"] as const,
  cleanerStats: ["cleaner-stats"] as const,
};
