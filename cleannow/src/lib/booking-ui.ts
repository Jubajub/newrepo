import type { BookingStatus } from "@prisma/client";
import type { BookingOptions } from "./options";
import { OPTION_KEYS, OPTION_LABELS } from "./options";

/** Couleurs des badges de statut. */
export const STATUS_BADGE: Record<BookingStatus, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-sky-100 text-sky-800",
  ON_THE_WAY: "bg-indigo-100 text-indigo-800",
  IN_PROGRESS: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-red-100 text-red-700",
};

export function isActiveStatus(status: BookingStatus): boolean {
  return status !== "COMPLETED" && status !== "CANCELLED";
}

export function optionList(options: BookingOptions): string[] {
  return OPTION_KEYS.filter((key) => options[key]).map((key) => OPTION_LABELS[key]);
}

/** Valeur pour <input type="datetime-local"> (heure locale). */
export function toLocalInputValue(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Bornes proposées pour une réservation planifiée : min = prochaine heure pleine + 1 h. */
export function scheduleDefaults(): { min: string; suggestion: string } {
  const min = new Date(Date.now() + 60 * 60 * 1000);
  min.setMinutes(0, 0, 0);
  const suggestion = new Date(min.getTime() + 60 * 60 * 1000);
  return { min: toLocalInputValue(min), suggestion: toLocalInputValue(suggestion) };
}
