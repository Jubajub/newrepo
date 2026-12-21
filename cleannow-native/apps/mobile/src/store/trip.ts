import { create } from "zustand";
import { haversineKm, interpolatePath, type LatLng } from "@cleannow/shared";
import { emitWithAck } from "../lib/socket";
import { showToast } from "./feedback";
import { useLive } from "./live";

const INTERVAL_MS = 2_000;
const STEPS = 15;
/** Déjà sur place : la démonstration repart d'un point situé à environ 2 km. */
const TOO_CLOSE_KM = 0.3;

interface TripState {
  /** Mission dont le trajet est simulé. */
  bookingId: string | null;
  progress: number;
  error: string | null;
}

/** Trajet simulé pour la démonstration. Il continue si l'on ouvre la messagerie ou un autre onglet. */
export const useTrip = create<TripState>()(() => ({ bookingId: null, progress: 0, error: null }));

let timer: ReturnType<typeof setInterval> | null = null;

export async function sharePosition(bookingId: string, point: LatLng): Promise<string | null> {
  useLive.getState().setPosition(bookingId, point);
  const ack = await emitWithAck("cleaner:update_location", { bookingId, ...point });
  return ack.ok ? null : (ack.message ?? "Position non transmise.");
}

export function stopTrip(): void {
  if (timer) clearInterval(timer);
  timer = null;
  useTrip.setState({ bookingId: null, progress: 0, error: null });
}

export function startTrip(bookingId: string, from: LatLng, to: LatLng): void {
  stopTrip();
  const start = haversineKm(from, to) < TOO_CLOSE_KM ? { lat: to.lat + 0.015, lng: to.lng - 0.012 } : from;
  const path = interpolatePath(start, to, STEPS);
  let index = 0;
  useTrip.setState({ bookingId });

  const step = () => {
    const point = path[index];
    if (!point) {
      stopTrip();
      showToast({ tone: "success", title: "Vous êtes arrivé", message: "Vous pouvez commencer le ménage." });
      return;
    }
    index += 1;
    useTrip.setState({ progress: index / path.length });
    void sharePosition(bookingId, point).then((error) => {
      if (useTrip.getState().bookingId === bookingId) useTrip.setState({ error });
    });
  };
  step();
  timer = setInterval(step, INTERVAL_MS);
}
