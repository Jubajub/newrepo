import type { StyleProp, ViewStyle } from "react-native";
import { z } from "zod";
import type { LatLng } from "@cleannow/shared";

export type MapMarkerKind = "home" | "cleaner" | "selected" | "live" | "request" | "me";

export interface MapMarker extends LatLng {
  id: string;
  kind: MapMarkerKind;
  /** Texte de l'infobulle. */
  label?: string;
  /** Texte affiché dans la pastille (initiales, prix). */
  text?: string;
}

export interface MapProps {
  markers: MapMarker[];
  center?: LatLng;
  /** Marqueur mobile : déplacé seul, sans renvoyer le reste de la carte. */
  live?: { id: string; point: LatLng };
  /** Trajet en pointillés ; son départ suit le marqueur mobile. */
  route?: [LatLng, LatLng] | null;
  /** Zone de recherche. */
  circle?: { center: LatLng; radiusKm: number } | null;
  /** Recadre la carte à chaque changement de cette clé. */
  fitKey: string;
  onPress?: (point: LatLng) => void;
  onMarkerPress?: (markerId: string) => void;
  style?: StyleProp<ViewStyle>;
}

const messageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("press"), lat: z.number(), lng: z.number() }),
  z.object({ type: z.literal("markerPress"), id: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type MapMessage = z.infer<typeof messageSchema>;

/** Les messages venant de la page web sont validés avant usage. */
export function parseMapMessage(data: string): MapMessage | null {
  try {
    return messageSchema.safeParse(JSON.parse(data)).data ?? null;
  } catch {
    return null;
  }
}
