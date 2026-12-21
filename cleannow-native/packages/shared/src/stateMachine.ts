import type { BookingStatus, Role } from "./enums";

/** Transitions autorisées pour une réservation. */
export const BOOKING_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  PENDING: ["ACCEPTED", "CANCELLED"],
  // Retour à PENDING : le prestataire se désiste, la demande repart automatiquement en recherche.
  ACCEPTED: ["ON_THE_WAY", "PENDING", "CANCELLED"],
  ON_THE_WAY: ["IN_PROGRESS", "PENDING", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

/** Rôles autorisés à déclencher chaque statut cible (hors acceptation, gérée par un endpoint dédié). */
const ACTORS_BY_TARGET: Record<BookingStatus, readonly Role[]> = {
  PENDING: ["CLEANER"],
  ACCEPTED: ["CLEANER"],
  ON_THE_WAY: ["CLEANER"],
  IN_PROGRESS: ["CLEANER"],
  COMPLETED: ["CLEANER"],
  CANCELLED: ["CLIENT", "CLEANER", "ADMIN"],
};

/** Statuts à partir desquels un client peut encore annuler. */
const CLIENT_CANCELLABLE: readonly BookingStatus[] = ["PENDING", "ACCEPTED"];

export function clientCanCancel(status: BookingStatus): boolean {
  return CLIENT_CANCELLABLE.includes(status);
}

/** Statuts à partir desquels un prestataire peut se désister sans annuler la commande du client. */
export function cleanerCanRelease(status: BookingStatus): boolean {
  return status === "ACCEPTED" || status === "ON_THE_WAY";
}

export function canTransition(from: BookingStatus, to: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[from].includes(to);
}

export type TransitionCheck = { ok: true } | { ok: false; reason: string };

export function checkTransition(from: BookingStatus, to: BookingStatus, actor: Role): TransitionCheck {
  if (!canTransition(from, to)) {
    return { ok: false, reason: `Transition impossible : ${from} → ${to}.` };
  }
  if (!ACTORS_BY_TARGET[to].includes(actor)) {
    return { ok: false, reason: "Vous n'êtes pas autorisé à effectuer cette action." };
  }
  if (to === "CANCELLED" && actor === "CLEANER" && cleanerCanRelease(from)) {
    return { ok: false, reason: "Utilisez le désistement : la demande du client sera proposée à un autre prestataire." };
  }
  if (to === "CANCELLED" && actor === "CLIENT" && !clientCanCancel(from)) {
    return { ok: false, reason: "La mission a déjà commencé : l'annulation n'est plus possible." };
  }
  return { ok: true };
}

export function nextCleanerStatus(current: BookingStatus): BookingStatus | null {
  switch (current) {
    case "ACCEPTED":
      return "ON_THE_WAY";
    case "ON_THE_WAY":
      return "IN_PROGRESS";
    case "IN_PROGRESS":
      return "COMPLETED";
    case "PENDING":
    case "COMPLETED":
    case "CANCELLED":
      return null;
  }
}

export const ACTIVE_BOOKING_STATUSES: readonly BookingStatus[] = [
  "PENDING",
  "ACCEPTED",
  "ON_THE_WAY",
  "IN_PROGRESS",
];

/** Statuts pendant lesquels un prestataire est engagé auprès du client. */
export const ASSIGNED_STATUSES: readonly BookingStatus[] = ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"];

export function isAssignedStatus(status: BookingStatus): boolean {
  return ASSIGNED_STATUSES.includes(status);
}

export function isActiveStatus(status: BookingStatus): boolean {
  return ACTIVE_BOOKING_STATUSES.includes(status);
}

export function isTerminalStatus(status: BookingStatus): boolean {
  return BOOKING_TRANSITIONS[status].length === 0;
}

/** Ordre de progression affiché dans la barre de suivi. */
export const BOOKING_PROGRESS_STEPS: readonly BookingStatus[] = [
  "PENDING",
  "ACCEPTED",
  "ON_THE_WAY",
  "IN_PROGRESS",
  "COMPLETED",
];
