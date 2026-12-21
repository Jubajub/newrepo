import type { LucideIcon } from "lucide-react-native";
import { ActivityIndicator, Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { makeStyles, radius, space, useColors, type ColorName } from "../../theme";
import { Txt } from "./Txt";

type Variant = "primary" | "sun" | "soft" | "ghost" | "danger";

const INK: Record<Variant, ColorName> = { primary: "brandInk", sun: "sunInk", soft: "brandText", ghost: "ink", danger: "danger" };

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: Variant;
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function Button({ title, onPress, variant = "primary", icon: Icon, loading = false, disabled = false, style }: ButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  const ink = INK[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [styles.base, styles[variant], pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      {loading ? <ActivityIndicator color={colors[ink]} /> : Icon ? <Icon size={19} color={colors[ink]} strokeWidth={2.4} /> : null}
      <Txt variant="strong" color={ink} numberOfLines={1}>{title}</Txt>
    </Pressable>
  );
}

interface IconButtonProps {
  icon: LucideIcon;
  /** Lu par les lecteurs d'écran. */
  label: string;
  onPress: () => void;
  tone?: "plain" | "raised" | "brand";
  color?: ColorName;
  filled?: boolean;
  badge?: number;
}

export function IconButton({ icon: Icon, label, onPress, tone = "plain", color, filled = false, badge = 0 }: IconButtonProps) {
  const styles = useStyles();
  const colors = useColors();
  const ink = colors[color ?? (tone === "brand" ? "brandInk" : "ink")];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge > 0 ? `${label}, ${badge} non lus` : label}
      hitSlop={6}
      style={({ pressed }) => [styles.icon, tone !== "plain" && styles[tone], pressed && styles.pressed]}
    >
      <Icon size={22} color={ink} fill={filled ? ink : "none"} strokeWidth={2.2} />
      {badge > 0 ? (
        <View style={styles.badge}>
          <Txt variant="caption" color="sunInk">{badge > 9 ? "9+" : badge}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: 52,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
  },
  primary: { backgroundColor: c.brand },
  sun: { backgroundColor: c.sun },
  soft: { backgroundColor: c.brandSoft },
  ghost: { borderWidth: 1.5, borderColor: c.line },
  danger: { backgroundColor: c.dangerSoft },
  pressed: { opacity: 0.75, transform: [{ scale: 0.985 }] },
  disabled: { opacity: 0.45 },
  icon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  raised: { backgroundColor: c.card, boxShadow: "0 2px 10px rgba(20,22,43,0.22)" },
  brand: { backgroundColor: c.brand },
  badge: {
    position: "absolute",
    top: -2,
    right: -4,
    minWidth: 20,
    paddingHorizontal: 5,
    borderRadius: radius.pill,
    alignItems: "center",
    backgroundColor: c.sun,
  },
}));
