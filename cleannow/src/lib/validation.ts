import { z } from "zod";
import { bookingOptionsSchema } from "./options";
import { MAX_DURATION_HOURS, MIN_DURATION_HOURS } from "./pricing";

const latitude = z.coerce.number().min(-90, "Latitude invalide.").max(90, "Latitude invalide.");
const longitude = z.coerce.number().min(-180, "Longitude invalide.").max(180, "Longitude invalide.");

export const registerSchema = z.object({
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase(),
  password: z.string().min(8, "Le mot de passe doit contenir au moins 8 caractères.").max(128),
  fullName: z.string().trim().min(2, "Le nom doit contenir au moins 2 caractères.").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[+0-9 .-]{6,20}$/, "Numéro de téléphone invalide.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
  role: z.enum(["CLIENT", "CLEANER"], { error: "Rôle invalide." }),
});

export const loginSchema = z.object({
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase(),
  password: z.string().min(1, "Mot de passe requis."),
});

export const coordinatesSchema = z.object({ lat: latitude, lng: longitude });

export const createBookingSchema = z
  .object({
    address: z.string().trim().min(3, "Adresse trop courte.").max(300),
    lat: latitude,
    lng: longitude,
    durationHours: z
      .number()
      .int("La durée doit être un nombre entier d'heures.")
      .min(MIN_DURATION_HOURS, `Durée minimale : ${MIN_DURATION_HOURS} h.`)
      .max(MAX_DURATION_HOURS, `Durée maximale : ${MAX_DURATION_HOURS} h.`),
    mode: z.enum(["NOW", "SCHEDULED"]),
    scheduledAt: z.iso.datetime({ offset: true, error: "Date planifiée invalide." }).optional(),
    options: bookingOptionsSchema,
  })
  .superRefine((value, ctx) => {
    if (value.mode !== "SCHEDULED") return;
    if (!value.scheduledAt) {
      ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "Choisissez une date et une heure." });
      return;
    }
    const date = new Date(value.scheduledAt).getTime();
    const now = Date.now();
    if (date < now + 30 * 60 * 1000) {
      ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "La date doit être au moins 30 minutes dans le futur." });
    } else if (date > now + 60 * 24 * 60 * 60 * 1000) {
      ctx.addIssue({ code: "custom", path: ["scheduledAt"], message: "La date ne peut pas dépasser 60 jours." });
    }
  });

export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const cleanerStatusSchema = z.object({
  status: z.enum(["ON_THE_WAY", "IN_PROGRESS", "COMPLETED"], { error: "Statut invalide." }),
});

export const availabilitySchema = z.object({
  isAvailable: z.boolean(),
  lat: latitude.optional(),
  lng: longitude.optional(),
});

export const reviewSchema = z.object({
  bookingId: z.string().min(1),
  rating: z.number().int().min(1, "Note minimale : 1.").max(5, "Note maximale : 5."),
  comment: z.string().trim().max(500, "Commentaire trop long (500 caractères max).").default(""),
});

export const geocodeQuerySchema = z.object({
  q: z.string().trim().min(3, "Saisissez au moins 3 caractères.").max(200),
});

export const idParamSchema = z.string().min(1).max(64);
