import type { BookingOptions, OptionKey } from "./options";
import { OPTION_KEYS, OPTION_LABELS } from "./options";

/** Tarif horaire de base facturé au client (en euros). */
export const BASE_HOURLY_RATE = 25;
/** Frais de service facturés au client, en pourcentage du sous-total. */
export const SERVICE_FEE_RATE = 0.12;
/** Commission prélevée sur la part du prestataire, en pourcentage du sous-total. */
export const CLEANER_COMMISSION_RATE = 0.08;
export const MIN_DURATION_HOURS = 1;
export const MAX_DURATION_HOURS = 6;

/** Prix forfaitaire des options, en centimes. */
export const OPTION_PRICES_CENTS: Record<OptionKey, number> = {
  ironing: 1200,
  windows: 1500,
  suppliesProvided: 800,
};

export interface PriceLine {
  label: string;
  amount: number;
}

export interface PriceBreakdown {
  durationHours: number;
  hourlyRate: number;
  basePrice: number;
  optionLines: PriceLine[];
  optionsTotal: number;
  subtotal: number;
  serviceFee: number;
  totalPrice: number;
  /** Commission prélevée sur le prestataire. */
  cleanerCommission: number;
  /** Revenu total de la plateforme = frais de service + commission. */
  platformFee: number;
  cleanerPayout: number;
}

const toEuros = (cents: number): number => Math.round(cents) / 100;

/**
 * Calcule le prix d'une prestation. Tous les calculs sont faits en centimes
 * entiers pour éviter les erreurs d'arrondi flottant.
 * Invariant : totalPrice === platformFee + cleanerPayout.
 */
export function computePrice(durationHours: number, options: BookingOptions): PriceBreakdown {
  if (!Number.isInteger(durationHours) || durationHours < MIN_DURATION_HOURS || durationHours > MAX_DURATION_HOURS) {
    throw new RangeError(`La durée doit être comprise entre ${MIN_DURATION_HOURS} et ${MAX_DURATION_HOURS} heures.`);
  }
  const baseCents = BASE_HOURLY_RATE * 100 * durationHours;
  const optionLines: PriceLine[] = [];
  let optionsCents = 0;
  for (const key of OPTION_KEYS) {
    if (options[key]) {
      optionsCents += OPTION_PRICES_CENTS[key];
      optionLines.push({ label: OPTION_LABELS[key], amount: toEuros(OPTION_PRICES_CENTS[key]) });
    }
  }
  const subtotalCents = baseCents + optionsCents;
  const serviceFeeCents = Math.round(subtotalCents * SERVICE_FEE_RATE);
  const commissionCents = Math.round(subtotalCents * CLEANER_COMMISSION_RATE);
  const totalCents = subtotalCents + serviceFeeCents;
  const payoutCents = subtotalCents - commissionCents;
  const platformCents = totalCents - payoutCents;

  return {
    durationHours,
    hourlyRate: BASE_HOURLY_RATE,
    basePrice: toEuros(baseCents),
    optionLines,
    optionsTotal: toEuros(optionsCents),
    subtotal: toEuros(subtotalCents),
    serviceFee: toEuros(serviceFeeCents),
    totalPrice: toEuros(totalCents),
    cleanerCommission: toEuros(commissionCents),
    platformFee: toEuros(platformCents),
    cleanerPayout: toEuros(payoutCents),
  };
}
