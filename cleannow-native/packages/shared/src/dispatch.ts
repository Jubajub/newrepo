/**
 * Règles d'attribution des demandes, partagées par l'API (qui les applique) et l'app (qui les affiche).
 * Elles ne dépendent que de l'âge de la demande : aucun état à restaurer après un redémarrage du serveur.
 */
export interface DispatchWave {
  afterMs: number;
  radiusKm: number;
}

export const DISPATCH_WAVES: readonly DispatchWave[] = [
  { afterMs: 0, radiusKm: 5 },
  { afterMs: 20_000, radiusKm: 10 },
  { afterMs: 45_000, radiusKm: 25 },
];

export const MAX_DISPATCH_RADIUS_KM = 25;

/** Durée pendant laquelle le prestataire préféré est seul à voir la demande. */
export const EXCLUSIVITY_MS = { immediate: 30_000, scheduled: 10 * 60_000 } as const;

/** Une demande immédiate sans réponse expire et est remboursée après ce délai. */
export const IMMEDIATE_EXPIRY_MS = 30 * 60_000;

/** Marge de trajet ajoutée entre deux missions d'un même prestataire. */
export const TRAVEL_BUFFER_MS = 30 * 60_000;

/** Un prestataire peut se mettre en route au plus tôt 2 h avant le créneau prévu. */
export const EARLY_START_MS = 2 * 3_600_000;

export const SERVICE_RADIUS_CHOICES_KM = [5, 10, 15, 25] as const;

export function exclusivityMs(immediate: boolean): number {
  return immediate ? EXCLUSIVITY_MS.immediate : EXCLUSIVITY_MS.scheduled;
}

/** Fin de l'exclusivité (timestamp), ou `null` si la demande est ouverte à tous. */
export function exclusiveUntil(input: { preferredCleanerId: string | null; dispatchedAt: number; immediate: boolean }): number | null {
  return input.preferredCleanerId === null ? null : input.dispatchedAt + exclusivityMs(input.immediate);
}

/** Rayon de recherche atteint par une demande ouverte à tous depuis `ageMs`. */
export function dispatchRadiusKm(ageMs: number): number {
  let radius = DISPATCH_WAVES[0]?.radiusKm ?? MAX_DISPATCH_RADIUS_KM;
  for (const wave of DISPATCH_WAVES) if (ageMs >= wave.afterMs) radius = wave.radiusKm;
  return radius;
}

export interface TimeSlot {
  start: number;
  end: number;
}

/** Vrai si les deux créneaux se chevauchent, marge de trajet comprise. */
export function slotsConflict(a: TimeSlot, b: TimeSlot, bufferMs: number = TRAVEL_BUFFER_MS): boolean {
  return a.start < b.end + bufferMs && b.start < a.end + bufferMs;
}

/** Date de la prochaine occurrence d'une réservation récurrente, toujours dans le futur. */
export function nextOccurrence(startsAt: Date, recurrence: "WEEKLY" | "BIWEEKLY", now: Date = new Date()): Date {
  const days = recurrence === "WEEKLY" ? 7 : 14;
  const next = new Date(startsAt);
  do next.setDate(next.getDate() + days);
  while (next.getTime() <= now.getTime());
  return next;
}
