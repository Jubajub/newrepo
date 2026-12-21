import { formatDay } from "./format";

const FIRST_HOUR = 8;
const LAST_HOUR = 20;
const BOOKABLE_DAYS = 14;
const NOTICE_MS = 3_600_000;

export function buildSlot(dayOffset: number, hour: number, now: Date = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour);
}

/** Heures réservables un jour donné, au moins une heure à l'avance. */
export function availableHours(dayOffset: number, now: Date = new Date()): number[] {
  return Array.from({ length: LAST_HOUR - FIRST_HOUR + 1 }, (_, i) => FIRST_HOUR + i).filter(
    (hour) => buildSlot(dayOffset, hour, now).getTime() - now.getTime() >= NOTICE_MS,
  );
}

/** Jours proposés : les 14 prochains, sauf aujourd'hui s'il n'y reste aucun créneau. */
export function bookableDays(now: Date = new Date()): { offset: number; label: string }[] {
  return Array.from({ length: BOOKABLE_DAYS }, (_, offset) => offset)
    .filter((offset) => availableHours(offset, now).length > 0)
    .map((offset) => ({ offset, label: formatDay(buildSlot(offset, 12, now), true) }));
}
