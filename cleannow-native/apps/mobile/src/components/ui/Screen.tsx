import type { ReactNode } from "react";
import { KeyboardAvoidingView, View, type StyleProp, type ViewStyle } from "react-native";
import { router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useConnection } from "../../store/connection";
import { makeStyles, space } from "../../theme";
import { IconButton } from "./Button";
import { ChevronLeft } from "./icons";
import { Torchon } from "./Torchon";
import { Txt } from "./Txt";

/** Bandeau affiché seulement quand le temps réel est coupé. */
export function ConnectionBar() {
  const styles = useStyles();
  const status = useConnection((s) => s.status);
  const message = useConnection((s) => s.message);
  if ((status !== "reconnecting" && status !== "error") || message === null) return null;
  return (
    <View style={styles.offline} accessibilityLiveRegion="polite">
      <Txt variant="caption" color="sunInk" center>{message}</Txt>
    </View>
  );
}

export function goBack(fallback: Href): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  /** Affiche un bouton retour ; écran ouvert s'il n'y a pas d'historique. */
  backTo?: Href;
  right?: ReactNode;
}

export function Header({ title, subtitle, backTo, right }: HeaderProps) {
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: top + space.sm }]}>
      <View style={styles.bar}>
        {backTo !== undefined ? <IconButton icon={ChevronLeft} label="Retour" onPress={() => goBack(backTo)} /> : null}
        <View style={[styles.flex, backTo === undefined && styles.indent]}>
          <Txt variant={backTo === undefined ? "title" : "heading"} numberOfLines={1} accessibilityRole="header">{title}</Txt>
          {subtitle ? <Txt variant="small" color="muted" numberOfLines={1}>{subtitle}</Txt> : null}
        </View>
        {right}
      </View>
      <ConnectionBar />
    </View>
  );
}

/** Barre d'action fixée en bas, bordée des liteaux du torchon. */
export function Footer({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={styles.footer}>
      <Torchon />
      <View style={[styles.footerBody, { paddingBottom: Math.max(bottom, space.md) }, style]}>{children}</View>
    </View>
  );
}

export function Screen({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <KeyboardAvoidingView behavior="padding" style={styles.screen}>
      {children}
    </KeyboardAvoidingView>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.bg },
  flex: { flex: 1 },
  indent: { paddingLeft: space.md },
  header: { backgroundColor: c.bg },
  bar: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.xs, paddingHorizontal: space.xs, paddingBottom: space.sm },
  offline: { backgroundColor: c.sun, paddingVertical: 6, paddingHorizontal: space.lg },
  footer: { backgroundColor: c.bg },
  footerBody: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.md },
}));
