import { z } from "zod";
import { SERVICE_RADIUS_CHOICES_KM } from "./dispatch";
import { BOOKING_STATUSES, RECURRENCES } from "./enums";
import { PRICING } from "./pricing";

const latitude = z.coerce.number().min(-90, "Latitude invalide").max(90, "Latitude invalide");
const longitude = z.coerce.number().min(-180, "Longitude invalide").max(180, "Longitude invalide");

export const registerSchema = z.object({
  email: z.email("Adresse e-mail invalide").transform((v) => v.trim().toLowerCase()),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères"),
  fullName: z.string().trim().min(2, "Le nom complet est requis"),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 .-]{8,20}$/, "Numéro de téléphone invalide"),
  role: z.enum(["CLIENT", "CLEANER"], { message: "Rôle invalide" }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email("Adresse e-mail invalide").transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1, "Le mot de passe est requis"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const DEMO_ACCOUNTS = {
  client: "client@demo.fr",
  cleaner1: "claire@demo.fr",
  cleaner2: "nadia@demo.fr",
  cleaner3: "sarah@demo.fr",
} as const;
export type DemoAccountKey = keyof typeof DEMO_ACCOUNTS;
export const DEMO_PASSWORD = "demo1234";

export const demoLoginSchema = z.object({
  account: z.enum(["client", "cleaner1", "cleaner2", "cleaner3"], { message: "Compte démo inconnu" }),
});
export type DemoLoginInput = z.infer<typeof demoLoginSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string().min(1, "Jeton de rafraîchissement requis"),
});

export const nearbyQuerySchema = z.object({
  lat: latitude,
  lng: longitude,
  radiusKm: z.coerce.number().positive().max(100).default(15),
});
export type NearbyQuery = z.infer<typeof nearbyQuerySchema>;

export const availabilitySchema = z.object({
  isAvailable: z.boolean(),
  lat: latitude.optional(),
  lng: longitude.optional(),
  serviceRadiusKm: z
    .number()
    .refine((v) => (SERVICE_RADIUS_CHOICES_KM as readonly number[]).includes(v), { message: "Rayon d'intervention invalide" })
    .optional(),
});
export type AvailabilityInput = z.infer<typeof availabilitySchema>;

export const availableBookingsQuerySchema = z.object({
  lat: latitude.optional(),
  lng: longitude.optional(),
});

export const bookingOptionsSchema = z.object({
  ironing: z.boolean().default(false),
  windows: z.boolean().default(false),
  suppliesProvided: z.boolean().default(false),
});

export const createBookingSchema = z.object({
  address: z.string().trim().min(3, "L'adresse est requise"),
  lat: latitude,
  lng: longitude,
  durationHours: z
    .number()
    .int("La durée doit être un nombre entier d'heures")
    .min(PRICING.minDurationHours, "Durée minimale : 1 heure")
    .max(PRICING.maxDurationHours, "Durée maximale : 6 heures"),
  scheduledAt: z
    .iso
    .datetime({ message: "Date planifiée invalide" })
    .nullable()
    .default(null)
    .refine((v) => v === null || new Date(v).getTime() > Date.now() - 60_000, {
      message: "La date planifiée doit être dans le futur",
    }),
  options: bookingOptionsSchema.default({ ironing: false, windows: false, suppliesProvided: false }),
  recurrence: z.enum(RECURRENCES, { message: "Récurrence invalide" }).default("NONE"),
  /** Prestataire sollicité en priorité, avant ouverture de la demande aux autres. */
  preferredCleanerId: z.string().min(1).nullable().default(null),
  notes: z.string().trim().max(300, "Consignes trop longues (300 caractères max)").default(""),
});
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const bookingsQuerySchema = z.object({
  scope: z.enum(["active", "past"], { message: "Filtre invalide" }).default("active"),
  cursor: z.string().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export type BookingsQuery = z.infer<typeof bookingsQuerySchema>;

export const sendMessageSchema = z.object({
  body: z.string().trim().min(1, "Le message est vide").max(1000, "Message trop long (1000 caractères max)"),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(BOOKING_STATUSES, { message: "Statut invalide" }),
});
export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

export const createReviewSchema = z.object({
  bookingId: z.string().min(1, "Réservation requise"),
  rating: z.number().int().min(1, "Note minimale : 1").max(5, "Note maximale : 5"),
  comment: z.string().trim().max(500, "Commentaire trop long (500 caractères max)").default(""),
});
export type CreateReviewInput = z.infer<typeof createReviewSchema>;

export const locationUpdateSchema = z.object({
  bookingId: z.string().min(1),
  lat: latitude,
  lng: longitude,
});
export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;
