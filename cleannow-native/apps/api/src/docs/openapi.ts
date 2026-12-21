import { z } from "zod";
import {
  availabilitySchema,
  BOOKING_EVENT_TYPES,
  BOOKING_STATUSES,
  createBookingSchema,
  createReviewSchema,
  demoLoginSchema,
  loginSchema,
  PAYMENT_STATUSES,
  RECURRENCES,
  refreshSchema,
  registerSchema,
  ROLES,
  sendMessageSchema,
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

type Shape = Record<string, JsonSchema>;
const str = { type: "string" };
const num = { type: "number" };
const int = { type: "integer" };
const bool = { type: "boolean" };
const date = { type: "string", format: "date-time" };
const enumOf = (values: readonly string[]) => ({ type: "string", enum: [...values] });
const nullable = (schema: JsonSchema) => ({ anyOf: [schema, { type: "null" }] });
const object = (properties: Shape) => ({ type: "object", properties });
const arrayOf = (name: string) => ({ type: "array", items: ref(name) });
const pageOf = (name: string) => object({ items: arrayOf(name), nextCursor: nullable(str) });
const query = (name: string, schema: JsonSchema, required = false) => ({ name, in: "query", required, schema });
const noContent = { description: "Fait" };

const card = {
  userId: str, fullName: str, bio: str, hourlyRate: num, ratingAvg: num, ratingCount: int, completedJobsCount: int, verified: bool,
};
const bookingCore = {
  id: str, address: str, lat: num, lng: num, scheduledAt: nullable(date), startsAt: date, durationHours: int,
  options: fromZod(createBookingSchema.shape.options), recurrence: enumOf(RECURRENCES), cleanerPayout: num, createdAt: date,
};
const party = object({
  id: str, fullName: str, phone: str, ratingAvg: nullable(num), verified: bool, currentLat: nullable(num), currentLng: nullable(num),
});

export const openApiDocument = {
  openapi: "3.1.0",
  info: {
    title: "CleanNow API",
    version: "2.0.0",
    description:
      "API de la marketplace de ménage à la demande CleanNow. Authentifiez-vous via `/api/auth/demo-login` puis cliquez sur **Authorize** avec l'accessToken.\n\n" +
      "**Temps réel (Socket.io)** — connexion avec `auth: { token }`. Rooms : `available_cleaners`, `user:<id>`, `booking:<id>`. " +
      "Serveur → mobile : `booking:new_request`, `booking:accepted`, `booking:status_changed`, `booking:taken`, `cleaner:location_updated`, `message:new`, `message:read`, `message:typing`. " +
      "Mobile → serveur : `booking:join`, `booking:leave`, `cleaner:update_location`, `message:typing`.\n\n" +
      "**Attribution** — une demande part au prestataire préféré s'il y en a un, puis par vagues de 5, 10 et 25 km. Avant l'acceptation, les prestataires ne reçoivent qu'une version anonymisée.",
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
      SendMessageInput: fromZod(sendMessageSchema),
      CleanerProfile: object({
        id: str, userId: str, bio: str, hourlyRate: num, isAvailable: bool, serviceRadiusKm: int, currentLat: nullable(num),
        currentLng: nullable(num), ratingAvg: num, ratingCount: int, completedJobsCount: int, verified: bool,
      }),
      User: object({
        id: str, email: str, fullName: str, phone: str, role: enumOf(ROLES), createdAt: date, cleanerProfile: nullable(ref("CleanerProfile")),
      }),
      AuthResponse: object({ accessToken: str, refreshToken: str, user: ref("User") }),
      NearbyCleaner: object({ ...card, lat: num, lng: num, distanceKm: num }),
      CleanerCard: object({ ...card, isAvailable: bool }),
      CleanerPublic: object({ ...card, isAvailable: bool, isFavorite: bool, reviews: arrayOf("Review") }),
      BookingSummary: object({
        ...bookingCore, clientId: str, cleanerId: nullable(str), clientName: str, cleanerName: nullable(str), totalPrice: num,
        status: enumOf(BOOKING_STATUSES), rating: nullable(int), unreadMessages: int,
      }),
      Booking: object({
        ...bookingCore, clientId: str, cleanerId: nullable(str), preferredCleanerId: nullable(str), dispatchedAt: date, notes: str,
        totalPrice: num, platformFee: num, status: enumOf(BOOKING_STATUSES), updatedAt: date, client: party, cleaner: nullable(party),
        payment: nullable(object({ id: str, amount: num, status: enumOf(PAYMENT_STATUSES), mockIntentId: str, createdAt: date })),
        review: nullable(ref("Review")),
        timeline: { type: "array", items: object({ id: str, type: enumOf(BOOKING_EVENT_TYPES), at: date }) },
      }),
      AvailableBooking: object({ ...bookingCore, clientFirstName: str, distanceKm: num, exclusiveUntil: nullable(date) }),
      Message: object({ id: str, bookingId: str, senderId: str, body: str, createdAt: date, readAt: nullable(date) }),
      Review: object({
        id: str, bookingId: str, authorId: str, authorName: str, targetId: str, rating: { type: "integer", minimum: 1, maximum: 5 },
        comment: str, createdAt: date,
      }),
      CleanerStats: object({
        todayEarnings: num, totalEarnings: num, upcomingEarnings: num, ratingAvg: num, ratingCount: int, completedJobsCount: int,
        week: { type: "array", items: object({ date: str, amount: num, missions: int }) }, recentReviews: arrayOf("Review"),
      }),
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
    "/api/auth/logout": {
      post: { tags: ["Auth"], summary: "Révoquer la session", requestBody: body("RefreshInput"), responses: { "204": noContent, ...errors } },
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
    "/api/cleaners/{id}": {
      get: { tags: ["Prestataires"], summary: "Fiche publique et derniers avis", security: secured, parameters: [idParam], responses: { "200": ok("Fiche", ref("CleanerPublic")), ...errors } },
    },
    "/api/favorites": {
      get: { tags: ["Prestataires"], summary: "Prestataires favoris", security: secured, responses: { "200": ok("Favoris", arrayOf("CleanerCard")), ...errors } },
    },
    "/api/favorites/{id}": {
      put: { tags: ["Prestataires"], summary: "Ajouter aux favoris", security: secured, parameters: [idParam], responses: { "204": noContent, ...errors } },
      delete: { tags: ["Prestataires"], summary: "Retirer des favoris", security: secured, parameters: [idParam], responses: { "204": noContent, ...errors } },
    },
    "/api/cleaner/availability": {
      patch: { tags: ["Espace prestataire"], summary: "Passer en ligne / hors ligne (+ position GPS, rayon d'intervention)", security: secured, requestBody: body("AvailabilityInput"), responses: { "200": ok("Profil mis à jour", ref("CleanerProfile")), ...errors } },
    },
    "/api/cleaner/available-bookings": {
      get: {
        tags: ["Espace prestataire"],
        summary: "Demandes accessibles maintenant : rayon, vague, planning et exclusivité pris en compte",
        security: secured,
        parameters: [
          { name: "lat", in: "query", required: false, schema: { type: "number" } },
          { name: "lng", in: "query", required: false, schema: { type: "number" } },
        ],
        responses: { "200": ok("Missions disponibles", { type: "array", items: ref("AvailableBooking") }), ...errors },
      },
    },
    "/api/cleaner/stats": {
      get: { tags: ["Espace prestataire"], summary: "Gains (jour, 7 jours, total, à venir), note et avis", security: secured, responses: { "200": ok("Statistiques", ref("CleanerStats")), ...errors } },
    },
    "/api/bookings": {
      post: { tags: ["Réservations"], summary: "Créer une réservation (prix calculé côté serveur, paiement AUTHORIZED)", security: secured, requestBody: body("CreateBookingInput"), responses: { "201": ok("Réservation créée", ref("Booking")), ...errors } },
      get: {
        tags: ["Réservations"],
        summary: "Réservations en cours ou passées, paginées",
        security: secured,
        parameters: [
          query("scope", { ...enumOf(["active", "past"]), default: "active" }),
          query("cursor", str),
          query("limit", { type: "integer", default: 20, maximum: 50 }),
        ],
        responses: { "200": ok("Page de réservations", pageOf("BookingSummary")), ...errors },
      },
    },
    "/api/bookings/{id}": {
      get: { tags: ["Réservations"], summary: "Détail d'une réservation", security: secured, parameters: [idParam], responses: { "200": ok("Réservation", ref("Booking")), ...errors } },
    },
    "/api/bookings/{id}/accept": {
      post: { tags: ["Réservations"], summary: "Accepter une mission (atomique, anti double-acceptation)", security: secured, parameters: [idParam], responses: { "200": ok("Mission acceptée", ref("Booking")), ...errors } },
    },
    "/api/bookings/{id}/decline": {
      post: { tags: ["Réservations"], summary: "Ignorer une demande", security: secured, parameters: [idParam], responses: { "204": noContent, ...errors } },
    },
    "/api/bookings/{id}/release": {
      post: { tags: ["Réservations"], summary: "Se désister : la demande repart en recherche", security: secured, parameters: [idParam], responses: { "204": noContent, ...errors } },
    },
    "/api/bookings/{id}/messages": {
      get: { tags: ["Messagerie"], summary: "Conversation de la mission", security: secured, parameters: [idParam], responses: { "200": ok("Messages", arrayOf("Message")), ...errors } },
      post: { tags: ["Messagerie"], summary: "Envoyer un message", security: secured, parameters: [idParam], requestBody: body("SendMessageInput"), responses: { "201": ok("Message envoyé", ref("Message")), ...errors } },
    },
    "/api/bookings/{id}/messages/read": {
      post: { tags: ["Messagerie"], summary: "Marquer la conversation comme lue", security: secured, parameters: [idParam], responses: { "204": noContent, ...errors } },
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
