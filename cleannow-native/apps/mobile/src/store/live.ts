import { create } from "zustand";
import type { LatLng } from "@cleannow/shared";

export interface LivePosition extends LatLng {
  at: number;
}

interface LiveState {
  /** Dernière position du prestataire, par réservation. */
  positions: Record<string, LivePosition>;
  /** Réservations dont l'interlocuteur est en train d'écrire. */
  typing: Record<string, boolean>;
  /** Conversation affichée : ses messages ne comptent pas comme non lus. */
  openChat: string | null;
  setPosition: (bookingId: string, point: LatLng) => void;
  setTyping: (bookingId: string, typing: boolean) => void;
  setOpenChat: (bookingId: string | null) => void;
  reset: () => void;
}

/**
 * État très changeant, volontairement hors du cache des requêtes : une position GPS
 * ne redessine que la carte et l'heure d'arrivée, pas l'écran entier.
 */
export const useLive = create<LiveState>()((set) => ({
  positions: {},
  typing: {},
  openChat: null,
  setPosition: (bookingId, { lat, lng }) =>
    set((s) => ({ positions: { ...s.positions, [bookingId]: { lat, lng, at: Date.now() } } })),
  setTyping: (bookingId, typing) =>
    set((s) => ((s.typing[bookingId] ?? false) === typing ? s : { typing: { ...s.typing, [bookingId]: typing } })),
  setOpenChat: (openChat) => set({ openChat }),
  reset: () => set({ positions: {}, typing: {}, openChat: null }),
}));
