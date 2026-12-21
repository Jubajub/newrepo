import { useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { makeStyles } from "../../theme";
import { mapHtml } from "./mapHtml";
import type { MapProps } from "./mapTypes";
import { useMapBridge } from "./useMapBridge";

export type { MapMarker } from "./mapTypes";

const SOURCE = {
  html: mapHtml("function send(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }"),
  baseUrl: "https://cleannow.app/",
};

export function MapView({ style, ...props }: MapProps) {
  const styles = useStyles();
  // `WebView<object>` : le paramètre générique par défaut rend les props inutilisables avec TypeScript 5.9.
  const webview = useRef<WebView<object>>(null);
  const { ready, receive, reload } = useMapBridge(props, (json) =>
    webview.current?.injectJavaScript(`window.__cleannowReceive && window.__cleannowReceive(${json}); true;`),
  );
  return (
    <View style={[styles.map, style]}>
      <WebView<object>
        ref={webview}
        originWhitelist={["*"]}
        source={SOURCE}
        onMessage={(event) => receive(event.nativeEvent.data)}
        // Le système peut fermer la page pour libérer de la mémoire : on la relance.
        onContentProcessDidTerminate={() => {
          reload();
          webview.current?.reload();
        }}
        onRenderProcessGone={() => {
          reload();
          webview.current?.reload();
        }}
        scrollEnabled={false}
        bounces={false}
        overScrollMode="never"
        setSupportMultipleWindows={false}
        style={[StyleSheet.absoluteFill, styles.web, !ready && styles.hidden]}
      />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  map: { overflow: "hidden", backgroundColor: c.line },
  web: { backgroundColor: "transparent" },
  hidden: { opacity: 0 },
}));
