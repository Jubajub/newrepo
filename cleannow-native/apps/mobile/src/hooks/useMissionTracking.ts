import * as Location from "expo-location";
import { useEffect } from "react";
import { haversineKm } from "@cleannow/shared";
import { sharePosition, useTrip } from "../store/trip";
import { useActiveBookings } from "./queries";

/** Au-delà, la position réelle est ignorée (émulateur localisé à l'étranger). */
const MAX_PLAUSIBLE_KM = 50;

/** Partage la position réelle du prestataire pendant ses trajets, quel que soit l'écran ouvert. */
export function useMissionTracking(): void {
  const mission = useActiveBookings().data?.find((b) => b.status === "ON_THE_WAY");
  const simulated = useTrip((s) => s.bookingId !== null);
  const { id, lat, lng } = mission ?? {};

  useEffect(() => {
    if (simulated || id === undefined || lat === undefined || lng === undefined) return undefined;
    let subscription: Location.LocationSubscription | null = null;
    let stopped = false;
    const watch = async () => {
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted || stopped) return;
      const started = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 5_000 },
        ({ coords }) => {
          const point = { lat: coords.latitude, lng: coords.longitude };
          if (haversineKm(point, { lat, lng }) <= MAX_PLAUSIBLE_KM) void sharePosition(id, point);
        },
      );
      if (stopped) started.remove();
      else subscription = started;
    };
    watch().catch(() => undefined);
    return () => {
      stopped = true;
      subscription?.remove();
    };
  }, [simulated, id, lat, lng]);
}
