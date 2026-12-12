export const ROLES = ["CLIENT", "CLEANER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const BOOKING_STATUSES = [
  "PENDING",
  "ACCEPTED",
  "ON_THE_WAY",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const PAYMENT_STATUSES = ["AUTHORIZED", "CAPTURED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const BOOKING_STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "En attente d'un prestataire",
  ACCEPTED: "Acceptée",
  ON_THE_WAY: "Prestataire en route",
  IN_PROGRESS: "Ménage en cours",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  AUTHORIZED: "Pré-autorisé",
  CAPTURED: "Encaissé",
  REFUNDED: "Remboursé",
};
