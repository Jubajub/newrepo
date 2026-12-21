const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
const SHORT_DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short" });
const TIME = new Intl.DateTimeFormat("fr-FR", { hour: "numeric", minute: "2-digit" });

const DAY_MS = 86_400_000;

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function formatTime(value: string | number | Date): string {
  return TIME.format(new Date(value)).replace(/^0(?=\d)/, "").replace(":", " h ");
}

/** « Aujourd'hui », « Demain », « Hier », sinon « Mardi 23 décembre ». */
export function formatDay(value: string | Date, short = false): string {
  const date = new Date(value);
  const days = Math.round((startOfDay(date) - startOfDay(new Date())) / DAY_MS);
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return "Demain";
  if (days === -1) return "Hier";
  return capitalize((short ? SHORT_DAY : DAY).format(date));
}

export function formatDateTime(value: string): string {
  return `${formatDay(value, true)}, ${formatTime(value)}`;
}

export function formatDistance(km: number): string {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace(".", ",")} km`;
}

export function formatRating(rating: number): string {
  return rating.toFixed(1).replace(".", ",");
}

export function firstName(fullName: string): string {
  return fullName.split(" ")[0] ?? fullName;
}

export function initials(fullName: string): string {
  return fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function plural(count: number, singular: string, plural = singular + "s"): string {
  return `${count} ${count > 1 ? plural : singular}`;
}
