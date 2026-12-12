import type { LatLng } from "@/lib/geo";

export type MarkerKind = "home" | "cleaner" | "job" | "me";

export interface MapMarker {
  id: string;
  position: LatLng;
  kind: MarkerKind;
  label: string;
  /** Texte affiché au survol / dans l'infobulle. */
  title?: string;
}

export interface MapViewProps {
  center: LatLng;
  zoom?: number;
  markers: MapMarker[];
  /** Trace une ligne pointillée (trajet prestataire → adresse). */
  route?: [LatLng, LatLng] | null;
  onMapClick?: (position: LatLng) => void;
  /** Cadre la carte sur ces points à chaque changement de `fitKey`. */
  fitKey?: string;
  fitPoints?: LatLng[];
  onMarkerClick?: (id: string) => void;
}
