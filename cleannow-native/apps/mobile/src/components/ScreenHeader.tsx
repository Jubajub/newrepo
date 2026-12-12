import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LogOut } from "lucide-react-native";
import { useSignOut } from "../hooks/useAuthActions";
import { useSession } from "../store/session";
import { confirmAction } from "../lib/dialogs";
import { colors, spacing } from "../theme";
import { ConnectionBanner } from "./ConnectionBanner";

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  left?: ReactNode;
  right?: ReactNode;
  showSignOut?: boolean;
  transparent?: boolean;
}

export function ScreenHeader({ title, subtitle, left, right, showSignOut = false, transparent = false }: ScreenHeaderProps) {
  const insets = useSafeAreaInsets();
  const signOut = useSignOut();
  const fullName = useSession((s) => s.user?.fullName);

  const confirmSignOut = () => {
    confirmAction({
      title: "Déconnexion",
      message: `Se déconnecter du compte ${fullName ?? ""} ?`,
      confirmLabel: "Se déconnecter",
      destructive: true,
      onConfirm: () => void signOut(),
    });
  };

  return (
    <View style={[styles.wrap, { paddingTop: insets.top }, transparent && styles.transparent]}>
      <View style={styles.row}>
        {left}
        <View style={styles.titles}>
          <Text style={styles.title} numberOfLines={1}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
        </View>
        {right}
        {showSignOut ? (
          <Pressable onPress={confirmSignOut} accessibilityRole="button" accessibilityLabel="Se déconnecter" hitSlop={10} style={styles.iconBtn}>
            <LogOut size={20} color={colors.text} />
          </Pressable>
        ) : null}
      </View>
      <ConnectionBanner />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { backgroundColor: colors.surface, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  transparent: { backgroundColor: "rgba(255,255,255,0.96)" },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.md },
  titles: { flex: 1 },
  title: { fontSize: 20, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 13, color: colors.textMuted },
  iconBtn: { padding: 6, borderRadius: 20, backgroundColor: colors.background },
});
