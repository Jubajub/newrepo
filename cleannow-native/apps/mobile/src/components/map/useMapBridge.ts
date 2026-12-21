import { useEffect, useEffectEvent, useState } from "react";
import { useScheme } from "../../theme";
import { parseMapMessage, type MapProps } from "./mapTypes";

/** Logique commune aux deux versions de la carte ; seul le transport des messages change. */
export function useMapBridge(props: Omit<MapProps, "style">, post: (json: string) => void) {
  const { markers, center, live, route = null, circle = null, fitKey, onPress, onMarkerPress } = props;
  const [ready, setReady] = useState(false);
  const dark = useScheme() === "dark";
  const send = useEffectEvent(post);

  // Comparée sous forme de texte : la carte n'est redessinée que si son contenu change vraiment.
  const state = JSON.stringify({ type: "state", dark, selectable: onPress !== undefined, markers, center, route, circle, fitKey });
  const move = live ? JSON.stringify({ type: "move", id: live.id, ...live.point }) : null;

  useEffect(() => {
    if (ready) send(state);
  }, [ready, state]);
  useEffect(() => {
    if (ready && move) send(move);
  }, [ready, move]);

  const receive = (data: string) => {
    const message = parseMapMessage(data);
    if (message?.type === "ready") setReady(true);
    else if (message?.type === "press") onPress?.({ lat: message.lat, lng: message.lng });
    else if (message?.type === "markerPress") onMarkerPress?.(message.id);
    else if (message?.type === "error") console.warn("[carte]", message.message);
  };
  return { ready, receive, reload: () => setReady(false) };
}
