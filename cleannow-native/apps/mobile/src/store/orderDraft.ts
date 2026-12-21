import { create } from "zustand";
import { DEFAULT_BOOKING_OPTIONS, type BookingOptions, type LatLng, type Recurrence } from "@cleannow/shared";

export interface PreferredCleaner {
  id: string;
  name: string;
}

interface OrderFields {
  point: LatLng | null;
  address: string;
  durationHours: number;
  later: boolean;
  dayOffset: number;
  hour: number | null;
  recurrence: Recurrence;
  options: BookingOptions;
  preferred: PreferredCleaner | null;
  notes: string;
}

interface OrderDraft extends OrderFields {
  update: (fields: Partial<OrderFields>) => void;
  reset: () => void;
}

const EMPTY: OrderFields = {
  point: null,
  address: "",
  durationHours: 2,
  later: false,
  dayOffset: 1,
  hour: null,
  recurrence: "NONE",
  options: DEFAULT_BOOKING_OPTIONS,
  preferred: null,
  notes: "",
};

/** Brouillon de commande : conservé d'un écran à l'autre, prérempli par « Refaire » et par la fiche d'un prestataire. */
export const useOrderDraft = create<OrderDraft>()((set) => ({
  ...EMPTY,
  update: (fields) => set(fields),
  reset: () => set(EMPTY),
}));
