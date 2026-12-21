import type { LucideIcon } from "lucide-react-native";
import { useEffect, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { makeStyles, radius, space, useColors } from "../../theme";
import { errorMessage } from "../../lib/http";
import { NATIVE_DRIVER } from "../../lib/motion";
import { Button } from "./Button";
import { CloudOff } from "./icons";
import { Txt } from "./Txt";

interface EmptyProps {
  icon: LucideIcon;
  title: string;
  message: string;
  action?: { label: string; onPress: () => void };
}

export function Empty({ icon: Icon, title, message, action }: EmptyProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.empty}>
      <View style={styles.badge}>
        <Icon size={30} color={colors.brandText} strokeWidth={2} />
      </View>
      <Txt variant="heading" center>{title}</Txt>
      <Txt color="muted" center style={styles.message}>{message}</Txt>
      {action ? <Button title={action.label} onPress={action.onPress} variant="soft" /> : null}
    </View>
  );
}

export function Failure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  return <Empty icon={CloudOff} title="Chargement impossible" message={errorMessage(error)} action={{ label: "Réessayer", onPress: onRetry }} />;
}

/** Silhouette du contenu à venir : la mise en page ne saute pas à l'arrivée des données. */
export function Skeleton({ rows = 3, height = 104 }: { rows?: number; height?: number }) {
  const styles = useStyles();
  const [pulse] = useState(() => new Animated.Value(0.45));
  useEffect(() => {
    const options = { duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: NATIVE_DRIVER };
    const loop = Animated.loop(
      Animated.sequence([Animated.timing(pulse, { toValue: 1, ...options }), Animated.timing(pulse, { toValue: 0.45, ...options })]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <View style={styles.skeleton} accessibilityLabel="Chargement en cours">
      {Array.from({ length: rows }, (_, i) => (
        <Animated.View key={i} style={[styles.bone, { height, opacity: pulse }]} />
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  empty: { alignItems: "center", gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.xl },
  badge: { width: 68, height: 68, borderRadius: radius.lg, alignItems: "center", justifyContent: "center", backgroundColor: c.brandSoft, marginBottom: space.sm },
  message: { maxWidth: 320, marginBottom: space.md },
  skeleton: { gap: space.md },
  bone: { borderRadius: radius.md, backgroundColor: c.line },
}));
