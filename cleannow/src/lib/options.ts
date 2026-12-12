import { z } from "zod";

/** Options supplémentaires d'une réservation (stockées en JSON). */
export const bookingOptionsSchema = z.object({
  ironing: z.boolean().default(false),
  windows: z.boolean().default(false),
  suppliesProvided: z.boolean().default(false),
});

export type BookingOptions = z.infer<typeof bookingOptionsSchema>;

export const DEFAULT_OPTIONS: BookingOptions = {
  ironing: false,
  windows: false,
  suppliesProvided: false,
};

export type OptionKey = keyof BookingOptions;

export const OPTION_LABELS: Record<OptionKey, string> = {
  ironing: "Repassage",
  windows: "Nettoyage des vitres",
  suppliesProvided: "Produits fournis par le prestataire",
};

export const OPTION_KEYS: readonly OptionKey[] = ["ironing", "windows", "suppliesProvided"];

/** Lit en sécurité la colonne JSON `options` (valeur inconnue venant de la base). */
export function parseOptions(value: unknown): BookingOptions {
  const parsed = bookingOptionsSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_OPTIONS;
}
