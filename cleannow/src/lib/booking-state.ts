import type { BookingStatus, Role } from "@prisma/client";

/** Statuts considérés comme une mission « en cours » (non terminale). */
export const ACTIVE_STATUSES: readonly BookingStatus[] = ["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"];
/** Statuts où un prestataire est engagé sur la mission. */
export const CLEANER_ACTIVE_STATUSES: readonly BookingStatus[] = ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"];

interface TransitionRule {
  to: BookingStatus;
  by: Role;
}

/**
 * Machine à états stricte des réservations.
 * Toute transition absente de cette table est refusée.
 */
const TRANSITIONS: Record<BookingStatus, readonly TransitionRule[]> = {
  PENDING: [
    { to: "ACCEPTED", by: "CLEANER" },
    { to: "CANCELLED", by: "CLIENT" },
    { to: "CANCELLED", by: "ADMIN" },
  ],
  ACCEPTED: [
    { to: "ON_THE_WAY", by: "CLEANER" },
    { to: "CANCELLED", by: "CLIENT" },
    { to: "CANCELLED", by: "ADMIN" },
  ],
  ON_THE_WAY: [
    { to: "IN_PROGRESS", by: "CLEANER" },
    { to: "CANCELLED", by: "ADMIN" },
  ],
  IN_PROGRESS: [
    { to: "COMPLETED", by: "CLEANER" },
    { to: "CANCELLED", by: "ADMIN" },
  ],
  COMPLETED: [],
  CANCELLED: [],
};

export function canTransition(from: BookingStatus, to: BookingStatus, role: Role): boolean {
  return TRANSITIONS[from].some((rule) => rule.to === to && rule.by === role);
}

export class TransitionError extends Error {
  constructor(
    public readonly from: BookingStatus,
    public readonly to: BookingStatus,
  ) {
    super(`Transition impossible : « ${STATUS_LABELS[from]} » → « ${STATUS_LABELS[to]} ».`);
    this.name = "TransitionError";
  }
}

export function assertTransition(from: BookingStatus, to: BookingStatus, role: Role): void {
  if (!canTransition(from, to, role)) {
    throw new TransitionError(from, to);
  }
}

/** Étape suivante pilotée par le prestataire, ou null s'il n'y en a pas. */
export function nextCleanerStatus(from: BookingStatus): BookingStatus | null {
  const rule = TRANSITIONS[from].find((r) => r.by === "CLEANER" && r.to !== "ACCEPTED");
  return rule ? rule.to : null;
}

export const STATUS_LABELS: Record<BookingStatus, string> = {
  PENDING: "Recherche d'un prestataire",
  ACCEPTED: "Prestataire assigné",
  ON_THE_WAY: "En route",
  IN_PROGRESS: "Ménage en cours",
  COMPLETED: "Terminé",
  CANCELLED: "Annulée",
};

/** Étapes affichées dans le suivi en direct, dans l'ordre. */
export const TRACKING_STEPS: readonly BookingStatus[] = ["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS", "COMPLETED"];
