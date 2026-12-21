export const ROLES = ["CLIENT", "CLEANER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const BOOKING_STATUSES = ["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = ["AUTHORIZED", "CAPTURED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const RECURRENCES = ["NONE", "WEEKLY", "BIWEEKLY"] as const;
export type Recurrence = (typeof RECURRENCES)[number];

/** Étapes journalisées dans la chronologie d'une réservation. */
export const BOOKING_EVENT_TYPES = [
  "CREATED",
  "ACCEPTED",
  "RELEASED",
  "ON_THE_WAY",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
  "EXPIRED",
] as const;
export type BookingEventType = (typeof BOOKING_EVENT_TYPES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Recherche en cours",
  ACCEPTED: "Acceptée",
  ON_THE_WAY: "En route",
  IN_PROGRESS: "Ménage en cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  AUTHORIZED: "Pré-autorisé",
  CAPTURED: "Encaissé",
  REFUNDED: "Remboursé",
};

export const RECURRENCE_LABELS: Record<Recurrence, string> = {
  NONE: "Une seule fois",
  WEEKLY: "Chaque semaine",
  BIWEEKLY: "Toutes les 2 semaines",
};

export const BOOKING_EVENT_LABELS: Record<BookingEventType, string> = {
  CREATED: "Demande envoyée",
  ACCEPTED: "Mission acceptée",
  RELEASED: "Désistement, nouvelle recherche",
  ON_THE_WAY: "Départ vers l'adresse",
  IN_PROGRESS: "Ménage commencé",
  COMPLETED: "Ménage terminé",
  CANCELLED: "Réservation annulée",
  EXPIRED: "Aucun prestataire disponible",
};
