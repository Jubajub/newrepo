import { z } from "zod";
import {
  availabilitySchema,
  BOOKING_STATUSES,
  createBookingSchema,
  createReviewSchema,
  demoLoginSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  updateStatusSchema,
} from "@cleannow/shared";

type JsonSchema = Record<string, unknown>;

/** Les schémas de requête sont générés directement à partir des schémas Zod partagés. */
function fromZod(schema: z.ZodType): JsonSchema {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" });
  return rest;
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: JsonSchema) => ({ content: { "application/json": { schema } } });
const body = (name: string) => ({ required: true, ...json(ref(name)) });
const ok = (description: string, schema: JsonSchema) => ({ description, ...json(schema) });
const errors = {
  "400": ok("Données invalides", ref("Error")),
  "401": ok("Non authentifié", ref("Error")),
  "403": ok("Rôle non autorisé", ref("Error")),
  "404": ok("Introuvable", ref("Error")),
  "409": ok("Conflit (transition ou acceptation concurrente)", ref("Error")),
};
const secured = [{ bearerAuth: [] }];
const idParam = { name: "id", in: "path", required: true, schema: { type: "string" } };

const party = {
  type: "object",
  properties: {
    id: { type: "string" },
    fullName: { type: "string" },
    phone: { type: "string" },
    ratingAvg: { type: ["number", "null"] },
    verified: { type: "boolean" },
    currentLat: { type: ["number", "null"] },
    currentLng: { type: ["number", "null"] },
  },
};

const cleanerProfile = {
  type: "object",
  properties: {
    id: { type: "string" },
    userId: { type: "string" },
    bio: { type: "string" },
    hourlyRate: { type: "number" },
    isAvailable: { type: "boolean" },
    currentLat: { type: ["number", "null"] },
    currentLng: { type: ["number", "null"] },
    ratingAvg: { type: "number" },
    completedJobsCount: { type: "integer" },
    verified: { type: "boolean" },
  },
};

const booking = {
  type: "object",
  properties: {
    id: { type: "string" },
    clientId: { type: "string" },
    cleanerId: { type: ["string", "null"] },
    address: { type: "string" },
    lat: { type: "number" },
    lng: { type: "number" },
    scheduledAt: { type: ["string", "null"], format: "date-time" },
    durationHours: { type: "integer" },
    options: fromZod(createBookingSchema.shape.options),
    totalPrice: { type: "number" },
    platformFee: { type: "number" },
    cleanerPayout: { type: "number" },
    status: { type: "string", enum: [...BOOKING_STATUSES] },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
    client: party,
    cleaner: { anyOf: [party, { type: "null" }] },
    payment: {
      anyOf: [
        {
          type: "object",
          properties: {
            id: { type: "string" },
            amount: { type: "number" },
            status: { type: "string", enum: ["AUTHORIZED", "CAPTURED", "REFUNDED"] },
            mockIntentId: { type: "string" },
          },
        },
        { type: "null" },
      ],
    },
    review: { anyOf: [ref("Review"), { type: "null" }] },
  },
};

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "CleanNow API",
    version: "1.0.0",
    description:
      "API de la marketplace de ménage à la demande CleanNow. Authentifiez-vous via `/api/auth/demo-login` puis cliquez sur **Authorize** avec l'accessToken.\n\n" +
      "**Temps réel (Socket.io)** — connexion avec `auth: { token }`. Rooms : `available_cleaners`, `user:<id>`, `booking:<id>`. " +
      "Serveur → mobile : `booking:new_request`, `booking:accepted`, `booking:status_changed`, `booking:taken`, `cleaner:location_updated`. " +
      "Mobile → serveur : `booking:join`, `booking:leave`, `cleaner:update_location`.",
  },
  servers: [{ url: "/" }],
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Error: {
        type: "object",
        properties: {
          error: {
            type: "object",
            properties: {
              code: { type: "string" },
              message: { type: "string" },
              details: { type: "array", items: { type: "object", properties: { path: { type: "string" }, message: { type: "string" } } } },
            },
          },
        },
      },
      RegisterInput: fromZod(registerSchema),
      LoginInput: fromZod(loginSchema),
      DemoLoginInput: fromZod(demoLoginSchema),
      RefreshInput: fromZod(refreshSchema),
      AvailabilityInput: fromZod(availabilitySchema),
      CreateBookingInput: fromZod(createBookingSchema),
      UpdateStatusInput: fromZod(updateStatusSchema),
      CreateReviewInput: fromZod(createReviewSchema),
      CleanerProfile: cleanerProfile,
      User: {
        type: "object",
        properties: {
          id: { type: "string" },
          email: { type: "string" },
          fullName: { type: "string" },
          phone: { type: "string" },
          role: { type: "string", enum: ["CLIENT", "CLEANER", "ADMIN"] },
          createdAt: { type: "string", format: "date-time" },
          cleanerProfile: { anyOf: [ref("CleanerProfile"), { type: "null" }] },
        },
      },
      AuthResponse: {
        type: "object",
        properties: { accessToken: { type: "string" }, refreshToken: { type: "string" }, user: ref("User") },
      },
      NearbyCleaner: {
        type: "object",
        properties: {
          userId: { type: "string" },
          fullName: { type: "string" },
          bio: { type: "string" },
          hourlyRate: { type: "number" },
          ratingAvg: { type: "number" },
          completedJobsCount: { type: "integer" },
          verified: { type: "boolean" },
          lat: { type: "number" },
          lng: { type: "number" },
          distanceKm: { type: "number" },
        },
      },
      Booking: booking,
      AvailableBooking: { allOf: [ref("Booking"), { type: "object", properties: { distanceKm: { type: ["number", "null"] } } }] },
      Review: {
        type: "object",
        properties: {
          id: { type: "string" },
          bookingId: { type: "string" },
          authorId: { type: "string" },
          authorName: { type: "string" },
          targetId: { type: "string" },
          rating: { type: "integer", minimum: 1, maximum: 5 },
          comment: { type: "string" },
          createdAt: { type: "string", format: "date-time" },
        },
      },
      CleanerStats: {
        type: "object",
        properties: {
          todayEarnings: { type: "number" },
          totalEarnings: { type: "number" },
          ratingAvg: { type: "number" },
          completedJobsCount: { type: "integer" },
          history: { type: "array", items: ref("Booking") },
          recentReviews: { type: "array", items: ref("Review") },
        },
      },
    },
  },
  paths: {
    "/health": {
      get: { tags: ["Système"], summary: "État du serveur", responses: { "200": ok("OK", { type: "object" }) } },
    },
    "/api/auth/register": {
      post: { tags: ["Auth"], summary: "Créer un compte", requestBody: body("RegisterInput"), responses: { "201": ok("Compte créé", ref("AuthResponse")), ...errors } },
    },
    "/api/auth/login": {
      post: { tags: ["Auth"], summary: "Connexion e-mail / mot de passe", requestBody: body("LoginInput"), responses: { "200": ok("Connecté", ref("AuthResponse")), ...errors } },
    },
    "/api/auth/demo-login": {
      post: {
        tags: ["Auth"],
        summary: "Connexion en 1 clic à un compte démo",
        description: "`client` = client@demo.fr, `cleaner1` = Claire, `cleaner2` = Nadia, `cleaner3` = Sarah.",
        requestBody: body("DemoLoginInput"),
        responses: { "200": ok("Connecté", ref("AuthResponse")), ...errors },
      },
    },
    "/api/auth/refresh": {
      post: { tags: ["Auth"], summary: "Renouveler les jetons", requestBody: body("RefreshInput"), responses: { "200": ok("Nouveaux jetons", ref("AuthResponse")), ...errors } },
    },
    "/api/auth/me": {
      get: { tags: ["Auth"], summary: "Profil courant", security: secured, responses: { "200": ok("Utilisateur", ref("User")), ...errors } },
    },
    "/api/cleaners/nearby": {
      get: {
        tags: ["Prestataires"],
        summary: "Prestataires en ligne à proximité (tri Haversine)",
        security: secured,
        parameters: [
          { name: "lat", in: "query", required: true, schema: { type: "number" } },
          { name: "lng", in: "query", required: true, schema: { type: "number" } },
          { name: "radiusKm", in: "query", required: false, schema: { type: "number", default: 15 } },
        ],
        responses: { "200": ok("Liste triée par distance", { type: "array", items: ref("NearbyCleaner") }), ...errors },
      },
    },
    "/api/cleaner/availability": {
      patch: { tags: ["Espace prestataire"], summary: "Passer en ligne / hors ligne (+ position GPS)", security: secured, requestBody: body("AvailabilityInput"), responses: { "200": ok("Profil mis à jour", ref("CleanerProfile")), ...errors } },
    },
    "/api/cleaner/available-bookings": {
      get: {
        tags: ["Espace prestataire"],
        summary: "Missions PENDING triées par distance",
        security: secured,
        parameters: [
          { name: "lat", in: "query", required: false, schema: { type: "number" } },
          { name: "lng", in: "query", required: false, schema: { type: "number" } },
        ],
        responses: { "200": ok("Missions disponibles", { type: "array", items: ref("AvailableBooking") }), ...errors },
      },
    },
    "/api/cleaner/stats": {
      get: { tags: ["Espace prestataire"], summary: "Gains, note moyenne et historique", security: secured, responses: { "200": ok("Statistiques", ref("CleanerStats")), ...errors } },
    },
    "/api/bookings": {
      post: { tags: ["Réservations"], summary: "Créer une réservation (prix calculé côté serveur, paiement AUTHORIZED)", security: secured, requestBody: body("CreateBookingInput"), responses: { "201": ok("Réservation créée", ref("Booking")), ...errors } },
      get: { tags: ["Réservations"], summary: "Historique filtré selon le rôle", security: secured, responses: { "200": ok("Réservations", { type: "array", items: ref("Booking") }), ...errors } },
    },
    "/api/bookings/{id}": {
      get: { tags: ["Réservations"], summary: "Détail d'une réservation", security: secured, parameters: [idParam], responses: { "200": ok("Réservation", ref("Booking")), ...errors } },
    },
    "/api/bookings/{id}/accept": {
      post: { tags: ["Réservations"], summary: "Accepter une mission (atomique, anti double-acceptation)", security: secured, parameters: [idParam], responses: { "200": ok("Mission acceptée", ref("Booking")), ...errors } },
    },
    "/api/bookings/{id}/status": {
      patch: {
        tags: ["Réservations"],
        summary: "Changer le statut (ACCEPTED → ON_THE_WAY → IN_PROGRESS → COMPLETED, ou CANCELLED)",
        description: "Le passage à COMPLETED capture le paiement dans la même transaction ; CANCELLED le rembourse.",
        security: secured,
        parameters: [idParam],
        requestBody: body("UpdateStatusInput"),
        responses: { "200": ok("Réservation mise à jour", ref("Booking")), ...errors },
      },
    },
    "/api/reviews": {
      post: { tags: ["Avis"], summary: "Noter une prestation terminée", security: secured, requestBody: body("CreateReviewInput"), responses: { "201": ok("Avis créé", ref("Review")), ...errors } },
    },
  },
} as const;
