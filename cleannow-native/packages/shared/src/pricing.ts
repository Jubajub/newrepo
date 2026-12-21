import type { Recurrence } from "./enums";

export interface BookingOptions {
  ironing: boolean;
  windows: boolean;
  suppliesProvided: boolean;
}

export const DEFAULT_BOOKING_OPTIONS: BookingOptions = {
  ironing: false,
  windows: false,
  suppliesProvided: false,
};

/** Grille tarifaire de la plateforme (en centimes pour éviter les erreurs d'arrondi). */
export const PRICING = {
  baseHourlyRateCents: 2500,
  ironingHourlyCents: 500,
  windowsFlatCents: 1500,
  suppliesFlatCents: 800,
  immediateFeeCents: 500,
  platformFeeRate: 0.2,
  /** Remise accordée au client sur une réservation récurrente. */
  recurringDiscountRate: 0.1,
  minDurationHours: 1,
  maxDurationHours: 6,
} as const;

export const BOOKING_OPTION_LABELS: Record<keyof BookingOptions, string> = {
  ironing: "Repassage",
  windows: "Nettoyage des vitres",
  suppliesProvided: "Produits fournis par le prestataire",
};

export interface PriceLine {
  label: string;
  amount: number;
}

export interface PriceBreakdown {
  lines: PriceLine[];
  totalPrice: number;
  platformFee: number;
  cleanerPayout: number;
}

export interface PriceInput {
  durationHours: number;
  options: BookingOptions;
  immediate: boolean;
  recurrence?: Recurrence;
}

function centsToEuros(cents: number): number {
  return Math.round(cents) / 100;
}

/** Calcul déterministe du prix : identique côté serveur (source de vérité) et côté mobile (aperçu). */
export function computePrice(input: PriceInput): PriceBreakdown {
  const hours = Math.min(
    PRICING.maxDurationHours,
    Math.max(PRICING.minDurationHours, Math.round(input.durationHours)),
  );
  const lineCents: { label: string; cents: number }[] = [
    { label: `Ménage ${hours} h × 25,00 €`, cents: hours * PRICING.baseHourlyRateCents },
  ];
  if (input.options.ironing) {
    lineCents.push({ label: `Repassage ${hours} h × 5,00 €`, cents: hours * PRICING.ironingHourlyCents });
  }
  if (input.options.windows) {
    lineCents.push({ label: "Nettoyage des vitres", cents: PRICING.windowsFlatCents });
  }
  if (input.options.suppliesProvided) {
    lineCents.push({ label: "Produits fournis", cents: PRICING.suppliesFlatCents });
  }
  if (input.immediate) {
    lineCents.push({ label: "Intervention immédiate", cents: PRICING.immediateFeeCents });
  }
  const subtotal = lineCents.reduce((sum, l) => sum + l.cents, 0);
  if (input.recurrence && input.recurrence !== "NONE") {
    lineCents.push({ label: "Remise abonnement −10 %", cents: -Math.round(subtotal * PRICING.recurringDiscountRate) });
  }
  const totalCents = lineCents.reduce((sum, l) => sum + l.cents, 0);
  const feeCents = Math.round(totalCents * PRICING.platformFeeRate);
  return {
    lines: lineCents.map((l) => ({ label: l.label, amount: centsToEuros(l.cents) })),
    totalPrice: centsToEuros(totalCents),
    platformFee: centsToEuros(feeCents),
    cleanerPayout: centsToEuros(totalCents - feeCents),
  };
}

export function formatEuros(amount: number): string {
  const [whole = "0", decimals = "00"] = Math.abs(amount).toFixed(2).split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  return `${amount < 0 ? "−" : ""}${grouped},${decimals}\u00a0€`;
}

export function describeOptions(options: BookingOptions): string[] {
  return (Object.keys(BOOKING_OPTION_LABELS) as (keyof BookingOptions)[])
    .filter((key) => options[key])
    .map((key) => BOOKING_OPTION_LABELS[key]);
}
