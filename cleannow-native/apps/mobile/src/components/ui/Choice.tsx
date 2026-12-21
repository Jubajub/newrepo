import type { LucideIcon } from "lucide-react-native";
import { Pressable, ScrollView, Switch, View, type StyleProp, type ViewStyle } from "react-native";
import { makeStyles, radius, space, useColors } from "../../theme";
import { Txt } from "./Txt";

interface Option<T> {
  value: T;
  label: string;
}

interface SegmentedProps<T> {
  /** Lu par les lecteurs d'écran. */
  label: string;
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  onBrand?: boolean;
}

/** Choix unique parmi quelques options toutes visibles. */
export function Segmented<T extends string | number | boolean>({ label, options, value, onChange, onBrand = false }: SegmentedProps<T>) {
  const styles = useStyles();
  return (
    <View style={[styles.track, onBrand && styles.trackOnBrand]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: selected }}
            style={[styles.segment, selected && styles.segmentOn]}
          >
            <Txt variant="smallStrong" center numberOfLines={2} color={selected ? "ink" : onBrand ? "brandInk" : "muted"}>
              {option.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Choix unique dans une liste qui défile (jours, heures). */
export function ChipRow<T extends string | number>({ label, options, value, onChange }: Omit<SegmentedProps<T | null>, "options"> & { options: readonly Option<T>[] }) {
  const styles = useStyles();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.bleed} accessibilityLabel={label}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            style={[styles.chip, selected && styles.chipOn]}
          >
            <Txt variant="smallStrong" color={selected ? "brandInk" : "ink"}>{option.label}</Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

interface ToggleProps {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
}

export function Toggle({ label, hint, value, onChange }: ToggleProps) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable style={styles.toggle} onPress={() => onChange(!value)} accessible={false}>
      <Txt variant="strong" style={styles.flex}>{label}</Txt>
      {hint ? <Txt variant="small" color="muted" tabular>{hint}</Txt> : null}
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={label}
        trackColor={{ false: colors.line, true: colors.brand }}
        thumbColor="#FFFFFF"
        // Couleur du curseur actif sur le web, absente des types de React Native.
        {...{ activeThumbColor: "#FFFFFF" }}
      />
    </Pressable>
  );
}

interface TagProps {
  label: string;
  icon?: LucideIcon;
  tone?: "neutral" | "brand" | "sun" | "ok" | "danger";
  style?: StyleProp<ViewStyle>;
}

const TAG_INK = { neutral: "muted", brand: "brandText", sun: "sunText", ok: "ok", danger: "danger" } as const;

export function Tag({ label, icon: Icon, tone = "neutral", style }: TagProps) {
  const styles = useStyles();
  const colors = useColors();
  const ink = TAG_INK[tone];
  return (
    <View style={[styles.tag, styles[`tag_${tone}`], style]}>
      {Icon ? <Icon size={14} color={colors[ink]} strokeWidth={2.4} /> : null}
      <Txt variant="caption" color={ink} numberOfLines={1}>{label}</Txt>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  track: { flexDirection: "row", padding: 4, gap: 2, borderRadius: radius.md, backgroundColor: c.sunken },
  trackOnBrand: { backgroundColor: "rgba(255,255,255,0.16)" },
  segment: { flex: 1, minHeight: 42, paddingHorizontal: 4, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  segmentOn: { backgroundColor: c.card, boxShadow: "0 1px 4px rgba(20,22,43,0.16)" },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
  chips: { gap: space.sm, paddingHorizontal: space.lg },
  chip: { minHeight: 44, paddingHorizontal: space.lg, borderRadius: radius.pill, justifyContent: "center", backgroundColor: c.sunken },
  chipOn: { backgroundColor: c.brand },
  toggle: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.md },
  tag: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.sm },
  tag_neutral: { backgroundColor: c.sunken },
  tag_brand: { backgroundColor: c.brandSoft },
  tag_sun: { backgroundColor: c.sunSoft },
  tag_ok: { backgroundColor: c.okSoft },
  tag_danger: { backgroundColor: c.dangerSoft },
}));
