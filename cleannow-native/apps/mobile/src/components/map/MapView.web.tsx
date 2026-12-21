import { useEffect, useEffectEvent, useRef } from "react";
import { View } from "react-native";
import { makeStyles } from "../../theme";
import { mapHtml } from "./mapHtml";
import type { MapProps } from "./mapTypes";
import { useMapBridge } from "./useMapBridge";

export type { MapMarker } from "./mapTypes";

const HTML = mapHtml("function send(m) { window.parent.postMessage(JSON.stringify(m), '*'); }");

type MapWindow = Window & { __cleannowReceive?: (message: unknown) => void };

/** Version web : la même page, dans une iframe. */
export function MapView({ style, ...props }: MapProps) {
  const styles = useStyles();
  const frame = useRef<HTMLIFrameElement>(null);
  const { receive } = useMapBridge(props, (json) => {
    (frame.current?.contentWindow as MapWindow | null | undefined)?.__cleannowReceive?.(JSON.parse(json));
  });

  const onMessage = useEffectEvent((event: MessageEvent<unknown>) => {
    if (event.source === frame.current?.contentWindow && typeof event.data === "string") receive(event.data);
  });
  useEffect(() => {
    const listener = (event: MessageEvent<unknown>) => onMessage(event);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  return (
    <View style={[styles.map, style]}>
      <iframe ref={frame} srcDoc={HTML} title="Carte" style={{ border: 0, width: "100%", height: "100%" }} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  map: { overflow: "hidden", backgroundColor: c.line },
}));
