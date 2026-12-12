import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import type { LatLng } from "@cleannow/shared";
import { colors, spacing } from "../theme";
import { LEAFLET_HTML } from "./leafletHtml";
import { parseMapMessage, type LeafletMapHandle, type LeafletMapProps, type MapMarker } from "./mapTypes";

export type { LeafletMapHandle, MapMarker, MapMarkerKind } from "./mapTypes";

/** Pont équivalent à `window.ReactNativeWebView` pour la version web (iframe). */
const WEB_BRIDGE = "<script>window.ReactNativeWebView={postMessage:function(m){window.parent.postMessage(m,'*');}};</script>";
const WEB_HTML = LEAFLET_HTML.replace("<head>", "<head>" + WEB_BRIDGE);

type MapWindow = Window & { __cleannowReceive?: (message: object) => void };

/** Variante web de la carte (Expo web) : même page Leaflet, dans une iframe. */
export const LeafletMap = forwardRef<LeafletMapHandle, LeafletMapProps>(function LeafletMap(
  { markers, center, zoom, route = null, selectable = false, fitKey, onPress, onMarkerPress, style },
  ref,
) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const onPressRef = useRef(onPress);
  const onMarkerPressRef = useRef(onMarkerPress);
  onPressRef.current = onPress;
  onMarkerPressRef.current = onMarkerPress;

  const post = useCallback((message: object) => {
    const win = frameRef.current?.contentWindow as MapWindow | null | undefined;
    win?.__cleannowReceive?.(message);
  }, []);

  useImperativeHandle(ref, () => ({
    flyTo: (point, z) => post({ type: "flyTo", lat: point.lat, lng: point.lng, zoom: z }),
  }), [post]);

  useEffect(() => {
    const listener = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || typeof event.data !== "string") return;
      const msg = parseMapMessage(event.data);
      if (!msg) return;
      if (msg.type === "ready") setReady(true);
      else if (msg.type === "press") onPressRef.current?.({ lat: msg.lat, lng: msg.lng });
      else if (msg.type === "markerPress") onMarkerPressRef.current?.(msg.id);
      else if (msg.message === "leaflet-load-failed") setFailed(true);
    };
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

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

  return (
    <View style={[styles.container, style]}>
      <iframe ref={frameRef} srcDoc={WEB_HTML} title="Carte CleanNow" style={{ border: "none", width: "100%", height: "100%" }} />
      {!ready && !failed ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.text}>Chargement de la carte…</Text>
        </View>
      ) : null}
      {failed ? (
        <View style={styles.overlay}>
          <Text style={styles.text}>Carte indisponible : connexion Internet requise.</Text>
        </View>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden", backgroundColor: "#E8EEF3" },
  overlay: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", gap: spacing.sm, backgroundColor: "rgba(232,238,243,0.92)" },
  text: { color: colors.textMuted, fontSize: 13 },
});
