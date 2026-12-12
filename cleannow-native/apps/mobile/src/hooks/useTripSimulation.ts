import { useCallback, useEffect, useRef, useState } from "react";
import { interpolatePath, type LatLng } from "@cleannow/shared";
import { emitWithAck } from "../lib/socket";

export const SIMULATION_INTERVAL_MS = 2_000;
const SIMULATION_STEPS = 15;

interface TripSimulation {
  running: boolean;
  progress: number;
  error: string | null;
  start: (from: LatLng, to: LatLng) => void;
  stop: () => void;
}

/**
 * Simule un trajet : envoie une position intermédiaire toutes les 2 secondes via `cleaner:update_location`,
 * pour tester le suivi en direct côté client sans se déplacer.
 */
export function useTripSimulation(bookingId: string, onPosition: (p: LatLng) => void, onArrived: () => void): TripSimulation {
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const onPositionRef = useRef(onPosition);
  const onArrivedRef = useRef(onArrived);
  onPositionRef.current = onPosition;
  onArrivedRef.current = onArrived;

  const stop = useCallback(() => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setRunning(false);
  }, []);

  const start = useCallback(
    (from: LatLng, to: LatLng) => {
      stop();
      const path = interpolatePath(from, to, SIMULATION_STEPS);
      let index = 0;
      setError(null);
      setProgress(0);
      setRunning(true);

      const tick = () => {
        const point = path[index];
        if (!point) {
          stop();
          onArrivedRef.current();
          return;
        }
        index += 1;
        onPositionRef.current(point);
        setProgress(index / path.length);
        void emitWithAck("cleaner:update_location", { bookingId, lat: point.lat, lng: point.lng }).then((ack) => {
          setError(ack.ok ? null : (ack.message ?? "Position non transmise."));
        });
      };
      tick();
      timer.current = setInterval(tick, SIMULATION_INTERVAL_MS);
    },
    [bookingId, stop],
  );

  useEffect(() => stop, [stop]);

  return { running, progress, error, start, stop };
}
