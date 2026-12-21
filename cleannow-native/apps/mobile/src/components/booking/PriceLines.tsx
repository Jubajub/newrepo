import { View } from "react-native";
import { formatEuros, type PriceLine } from "@cleannow/shared";
import { makeStyles, space } from "../../theme";
import { Txt } from "../ui";

export function InfoLine({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.line}>
      <Txt color="muted" style={styles.label}>{label}</Txt>
      <Txt variant={strong ? "heading" : "body"} tabular style={styles.value}>{value}</Txt>
    </View>
  );
}

export function PriceLines({ lines, total }: { lines: PriceLine[]; total?: { label: string; amount: number } }) {
  const styles = useStyles();
  return (
    <View style={styles.lines}>
      {lines.map((l) => (
        <InfoLine key={l.label} label={l.label} value={formatEuros(l.amount)} />
      ))}
      {total ? <InfoLine label={total.label} value={formatEuros(total.amount)} strong /> : null}
    </View>
  );
}

const useStyles = makeStyles(() => ({
  lines: { gap: space.sm },
  line: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: space.lg },
  label: { flexShrink: 0, maxWidth: "65%" },
  value: { flexShrink: 1, textAlign: "right" },
}));
