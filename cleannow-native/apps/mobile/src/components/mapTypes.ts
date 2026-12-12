import type { StyleProp, ViewStyle } from "react-native";
import { z } from "zod";
import type { LatLng } from "@cleannow/shared";

export type MapMarkerKind = "client" | "destination" | "cleaner" | "active" | "me";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: MapMarkerKind;
  /** Texte de l'infobulle. */
  label?: string;
  /** Initiales affichées dans la pastille (3 caractères max). */
  initials?: string;
}

export interface LeafletMapHandle {
  flyTo: (point: LatLng, zoom?: number) => void;
}

export interface LeafletMapProps {
  markers: MapMarker[];
  center?: LatLng;
  zoom?: number;
  /** Tracé (pointillés) affiché sur la carte, ex. itinéraire prestataire → client. */
  route?: LatLng[] | null;
  /** Active la sélection d'un point par tap. */
  selectable?: boolean;
  /** Recadre la carte sur les marqueurs à chaque changement de cette clé. */
  fitKey?: string;
  onPress?: (point: LatLng) => void;
  onMarkerPress?: (markerId: string) => void;
  style?: StyleProp<ViewStyle>;
}

/** Messages Web → application, validés avant usage. */
export const incomingMapMessageSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("press"), lat: z.number(), lng: z.number() }),
  z.object({ type: z.literal("markerPress"), id: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type IncomingMapMessage = z.infer<typeof incomingMapMessageSchema>;

export function parseMapMessage(data: string): IncomingMapMessage | null {
  try {
    const parsed = incomingMapMessageSchema.safeParse(JSON.parse(data));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
