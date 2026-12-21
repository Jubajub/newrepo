import type {
  AuthResponse,
  AvailabilityInput,
  AvailableBookingDTO,
  BookingDTO,
  BookingStatus,
  BookingsQuery,
  BookingSummaryDTO,
  CleanerCardDTO,
  CleanerProfileDTO,
  CleanerPublicDTO,
  CleanerStatsDTO,
  CreateBookingInput,
  CreateReviewInput,
  DemoAccountKey,
  LatLng,
  LoginInput,
  MessageDTO,
  NearbyCleanerDTO,
  PageDTO,
  RegisterInput,
  ReviewDTO,
  UserDTO,
} from "@cleannow/shared";
import { apiRequest } from "./http";

const booking = (id: string, action = "") => `/api/bookings/${encodeURIComponent(id)}${action}`;
const favorite = (id: string) => `/api/favorites/${encodeURIComponent(id)}`;

export const api = {
  login: (body: LoginInput) => apiRequest<AuthResponse>("/api/auth/login", { method: "POST", body, auth: false }),
  register: (body: RegisterInput) => apiRequest<AuthResponse>("/api/auth/register", { method: "POST", body, auth: false }),
  demoLogin: (account: DemoAccountKey) =>
    apiRequest<AuthResponse>("/api/auth/demo-login", { method: "POST", body: { account }, auth: false }),
  logout: (refreshToken: string) => apiRequest<null>("/api/auth/logout", { method: "POST", body: { refreshToken }, auth: false }),
  me: () => apiRequest<UserDTO>("/api/auth/me"),

  nearbyCleaners: ({ lat, lng }: LatLng) =>
    apiRequest<NearbyCleanerDTO[]>(`/api/cleaners/nearby?lat=${lat}&lng=${lng}&radiusKm=15`),
  cleaner: (id: string) => apiRequest<CleanerPublicDTO>(`/api/cleaners/${encodeURIComponent(id)}`),
  favorites: () => apiRequest<CleanerCardDTO[]>("/api/favorites"),
  setFavorite: (id: string, on: boolean) => apiRequest<null>(favorite(id), { method: on ? "PUT" : "DELETE" }),

  setAvailability: (body: AvailabilityInput) => apiRequest<CleanerProfileDTO>("/api/cleaner/availability", { method: "PATCH", body }),
  radar: () => apiRequest<AvailableBookingDTO[]>("/api/cleaner/available-bookings"),
  stats: () => apiRequest<CleanerStatsDTO>("/api/cleaner/stats"),

  createBooking: (body: CreateBookingInput) => apiRequest<BookingDTO>("/api/bookings", { method: "POST", body }),
  bookings: (scope: BookingsQuery["scope"], cursor: string | null = null) =>
    apiRequest<PageDTO<BookingSummaryDTO>>(`/api/bookings?scope=${scope}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`),
  booking: (id: string) => apiRequest<BookingDTO>(booking(id)),
  accept: (id: string) => apiRequest<BookingDTO>(booking(id, "/accept"), { method: "POST" }),
  decline: (id: string) => apiRequest<null>(booking(id, "/decline"), { method: "POST" }),
  release: (id: string) => apiRequest<null>(booking(id, "/release"), { method: "POST" }),
  setStatus: (id: string, status: BookingStatus) => apiRequest<BookingDTO>(booking(id, "/status"), { method: "PATCH", body: { status } }),

  messages: (id: string) => apiRequest<MessageDTO[]>(booking(id, "/messages")),
  sendMessage: (id: string, body: string) => apiRequest<MessageDTO>(booking(id, "/messages"), { method: "POST", body: { body } }),
  readMessages: (id: string) => apiRequest<null>(booking(id, "/messages/read"), { method: "POST" }),

  createReview: (body: CreateReviewInput) => apiRequest<ReviewDTO>("/api/reviews", { method: "POST", body }),
};
