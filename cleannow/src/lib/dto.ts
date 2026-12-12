import type { BookingStatus, PaymentStatus, Role } from "@prisma/client";
import type { BookingOptions } from "./options";

/** Types échangés entre l'API et l'interface (sérialisables en JSON). */

export interface MeDTO {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

export interface CleanerPublicDTO {
  id: string;
  fullName: string;
  phone: string | null;
  ratingAvg: number;
  completedJobsCount: number;
  verified: boolean;
  bio: string;
  lat: number | null;
  lng: number | null;
}

export interface BookingDTO {
  id: string;
  status: BookingStatus;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: string | null;
  durationHours: number;
  options: BookingOptions;
  totalPrice: number;
  platformFee: number;
  cleanerPayout: number;
  createdAt: string;
  updatedAt: string;
  client: { id: string; fullName: string; phone: string | null };
  cleaner: CleanerPublicDTO | null;
  payment: { status: PaymentStatus; amount: number; mockIntentId: string } | null;
  review: { rating: number; comment: string } | null;
  /** Distance prestataire → adresse (km), si connue. */
  cleanerDistanceKm: number | null;
  etaMinutes: number | null;
}

export interface NearbyCleanerDTO {
  id: string;
  firstName: string;
  lat: number;
  lng: number;
  ratingAvg: number;
  distanceKm: number;
  verified: boolean;
}

export interface FeedItemDTO {
  id: string;
  address: string;
  lat: number;
  lng: number;
  distanceKm: number;
  etaMinutes: number;
  durationHours: number;
  options: BookingOptions;
  scheduledAt: string | null;
  cleanerPayout: number;
  clientFirstName: string;
  createdAt: string;
}

export interface CleanerProfileDTO {
  isAvailable: boolean;
  lat: number | null;
  lng: number | null;
  ratingAvg: number;
  completedJobsCount: number;
  verified: boolean;
  hourlyRate: number;
  bio: string;
}

export interface DashboardDTO {
  profile: CleanerProfileDTO;
  earningsToday: number;
  earningsTotal: number;
  jobsToday: number;
  activeBooking: BookingDTO | null;
  history: BookingDTO[];
}

export interface GeocodeResultDTO {
  label: string;
  lat: number;
  lng: number;
}
