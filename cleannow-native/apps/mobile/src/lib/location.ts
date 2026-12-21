import * as Location from "expo-location";
import { Platform } from "react-native";
import type { LatLng } from "@cleannow/shared";
import { DEFAULT_LOCATION } from "../config/api";

export interface CurrentPosition {
  coords: LatLng;
  /** Renseigné quand la position réelle n'a pas pu être lue. */
  warning: string | null;
}

export async function getCurrentPosition(): Promise<CurrentPosition> {
  const fallback = (warning: string) => ({ coords: DEFAULT_LOCATION, warning });
  try {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) return fallback("Localisation refusée. Saisissez l'adresse ou touchez la carte.");
    const last = await Location.getLastKnownPositionAsync({ maxAge: 60_000 });
    const { coords } = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    return { coords: { lat: coords.latitude, lng: coords.longitude }, warning: null };
  } catch {
    return fallback("Position GPS indisponible. Saisissez l'adresse ou touchez la carte.");
  }
}

/** Adresse lisible d'un point (géocodeur du téléphone, sans clé API). */
export async function addressOf({ lat, lng }: LatLng): Promise<string | null> {
  // Les navigateurs n'offrent pas de géocodeur.
  if (Platform.OS === "web") return null;
  try {
    const [place] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    if (!place) return null;
    const street = [place.streetNumber, place.street].filter(Boolean).join(" ");
    const city = [place.postalCode, place.city].filter(Boolean).join(" ");
    return [street, city].filter(Boolean).join(", ") || place.name;
  } catch {
    return null;
  }
}

export async function findAddress(address: string): Promise<LatLng | null> {
  if (Platform.OS === "web") throw new Error("Géocodeur indisponible");
  const [place] = await Location.geocodeAsync(address);
  return place ? { lat: place.latitude, lng: place.longitude } : null;
}
