import { StyleSheet, Text, View } from "react-native";
import { WifiOff } from "lucide-react-native";
import { useConnection } from "../store/connection";
import { colors, spacing } from "../theme";

/** Bannière affichée quand la connexion temps réel (WebSocket) est perdue. */
export function ConnectionBanner() {
  const status = useConnection((s) => s.socketStatus);
  const message = useConnection((s) => s.lastError);
  if (status !== "reconnecting" && status !== "error") return null;
  return (
    <View style={[styles.banner, status === "error" && styles.error]} accessibilityLiveRegion="polite">
      <WifiOff size={16} color={colors.white} />
      <Text style={styles.text}>{message ?? "Connexion temps réel perdue. Reconnexion…"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.warning,
    paddingVertical: 8,
    paddingHorizontal: spacing.lg,
  },
  error: { backgroundColor: colors.danger },
  text: { color: colors.white, fontSize: 13, fontWeight: "600", flex: 1 },
});
