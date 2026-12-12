export interface DayOption {
  offset: number;
  label: string;
}

export const DAY_OPTIONS: DayOption[] = [
  { offset: 0, label: "Aujourd'hui" },
  { offset: 1, label: "Demain" },
  { offset: 2, label: "Après-demain" },
];

const FIRST_HOUR = 8;
const LAST_HOUR = 20;

/** Créneaux horaires disponibles pour un jour donné (au moins 1 h dans le futur). */
export function availableHours(dayOffset: number, now: Date = new Date()): number[] {
  const hours: number[] = [];
  for (let h = FIRST_HOUR; h <= LAST_HOUR; h += 1) {
    const slot = buildSlot(dayOffset, h, now);
    if (slot.getTime() - now.getTime() >= 60 * 60 * 1000) hours.push(h);
  }
  return hours;
}

export function buildSlot(dayOffset: number, hour: number, now: Date = new Date()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, 0, 0, 0);
  return d;
}
