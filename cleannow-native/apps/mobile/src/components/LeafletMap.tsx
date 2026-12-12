import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { z } from "zod";
import type { LatLng } from "@cleannow/shared";
import { colors, radius, spacing } from "../theme";
import { LEAFLET_HTML } from "./leafletHtml";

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

interface LeafletMapProps {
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

const incomingSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("ready") }),
  z.object({ type: z.literal("press"), lat: z.number(), lng: z.number() }),
  z.object({ type: z.literal("markerPress"), id: z.string() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);

/**
 * Carte réutilisable sans clé API : Leaflet + OpenStreetMap dans une WebView.
 * Fonctionne immédiatement dans Expo Go (iOS et Android).
 */
export const LeafletMap = forwardRef<LeafletMapHandle, LeafletMapProps>(function LeafletMap(
  { markers, center, zoom, route = null, selectable = false, fitKey, onPress, onMarkerPress, style },
  ref,
) {
  // `WebView<object>` : le paramètre générique par défaut (`undefined`) rend les props `never` avec TypeScript 5.9.
  const webviewRef = useRef<WebView<object>>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const onPressRef = useRef(onPress);
  const onMarkerPressRef = useRef(onMarkerPress);
  onPressRef.current = onPress;
  onMarkerPressRef.current = onMarkerPress;

  const post = useCallback((message: object) => {
    webviewRef.current?.injectJavaScript(
      `window.__cleannowReceive && window.__cleannowReceive(${JSON.stringify(message)}); true;`,
    );
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (point, z) => post({ type: "flyTo", lat: point.lat, lng: point.lng, zoom: z }),
  }), [post]);

  const markersJson = JSON.stringify(markers);
  const routeJson = JSON.stringify(route);
  const centerJson = JSON.stringify(center ?? null);

  useEffect(() => {
    if (!ready) return;
    post({
      type: "state",
      markers: JSON.parse(markersJson) as MapMarker[],
      route: JSON.parse(routeJson) as LatLng[] | null,
      center: JSON.parse(centerJson) as LatLng | null,
      zoom,
      selectable,
      fitKey: fitKey ?? null,
    });
  }, [ready, markersJson, routeJson, centerJson, zoom, selectable, fitKey, post]);

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    let raw: unknown;
    try {
      raw = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    const parsed = incomingSchema.safeParse(raw);
    if (!parsed.success) return;
    const msg = parsed.data;
    switch (msg.type) {
      case "ready":
        setFailed(false);
        setReady(true);
        break;
      case "press":
        onPressRef.current?.({ lat: msg.lat, lng: msg.lng });
        break;
      case "markerPress":
        onMarkerPressRef.current?.(msg.id);
        break;
      case "error":
        if (msg.message === "leaflet-load-failed") setFailed(true);
        break;
    }
  }, []);

  const retry = () => {
    setReady(false);
    setFailed(false);
    setReloadKey((k) => k + 1);
  };

  return (
    <View style={[styles.container, style]}>
      <WebView<object>
        key={reloadKey}
        ref={webviewRef}
        originWhitelist={["*"]}
        source={{ html: LEAFLET_HTML, baseUrl: "https://cleannow.app/" }}
        onMessage={handleMessage}
        onError={() => setFailed(true)}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={styles.webview}
      />
      {!ready && !failed ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.overlayText}>Chargement de la carte…</Text>
        </View>
      ) : null}
      {failed ? (
        <View style={styles.overlay}>
          <Text style={styles.overlayTitle}>Carte indisponible</Text>
          <Text style={styles.overlayText}>Une connexion Internet est nécessaire pour afficher la carte.</Text>
          <Pressable onPress={retry} style={styles.retry} accessibilityRole="button">
            <Text style={styles.retryText}>Réessayer</Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden", backgroundColor: "#E8EEF3" },
  webview: { flex: 1, backgroundColor: "transparent" },
  overlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(232,238,243,0.92)",
    padding: spacing.xl,
    gap: spacing.sm,
  },
  overlayTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  overlayText: { fontSize: 13, color: colors.textMuted, textAlign: "center" },
  retry: {
    marginTop: spacing.sm,
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
  },
  retryText: { color: colors.white, fontWeight: "700" },
});
