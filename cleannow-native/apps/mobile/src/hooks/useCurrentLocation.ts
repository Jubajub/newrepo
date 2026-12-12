import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import type { LatLng } from "@cleannow/shared";
import { DEFAULT_LOCATION } from "../config/api";

export interface CurrentLocationState {
  coords: LatLng | null;
  loading: boolean;
  /** Vrai si la position affichée est la position par défaut (permission refusée ou GPS indisponible). */
  isFallback: boolean;
  error: string | null;
  refresh: () => Promise<LatLng>;
}

export async function getCurrentCoords(): Promise<{ coords: LatLng; isFallback: boolean; error: string | null }> {
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (permission.status !== "granted") {
      return {
        coords: DEFAULT_LOCATION,
        isFallback: true,
        error: "Localisation refusée : position par défaut (Nice centre). Vous pouvez choisir un point sur la carte.",
      };
    }
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
    const position = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { coords: { lat: position.coords.latitude, lng: position.coords.longitude }, isFallback: false, error: null };
  } catch {
    return {
      coords: DEFAULT_LOCATION,
      isFallback: true,
      error: "Position GPS indisponible : position par défaut (Nice centre) utilisée.",
    };
  }
}

export function useCurrentLocation(): CurrentLocationState {
  const [coords, setCoords] = useState<LatLng | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFallback, setIsFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    const result = await getCurrentCoords();
    setCoords(result.coords);
    setIsFallback(result.isFallback);
    setError(result.error);
    setLoading(false);
    return result.coords;
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { coords, loading, isFallback, error, refresh };
}

/** Adresse lisible à partir de coordonnées (géocodeur natif de l'OS, sans clé API). */
export async function reverseGeocode(coords: LatLng): Promise<string | null> {
  try {
    const [first] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng });
    if (!first) return null;
    const street = [first.streetNumber, first.street].filter(Boolean).join(" ");
    const city = [first.postalCode, first.city].filter(Boolean).join(" ");
    const label = [street, city].filter((part) => part.length > 0).join(", ");
    return label.length > 0 ? label : (first.name ?? null);
  } catch {
    return null;
  }
}
