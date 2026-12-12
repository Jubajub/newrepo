import { StyleSheet, Text, View } from "react-native";
import { formatEuros, type PriceBreakdown } from "@cleannow/shared";
import { colors, spacing } from "../theme";

export function PriceSummary({ price }: { price: PriceBreakdown }) {
  return (
    <View style={styles.box}>
      {price.lines.map((line) => (
        <View key={line.label} style={styles.row}>
          <Text style={styles.label}>{line.label}</Text>
          <Text style={styles.value}>{formatEuros(line.amount)}</Text>
        </View>
      ))}
      <View style={styles.separator} />
      <View style={styles.row}>
        <Text style={styles.total}>Total TTC</Text>
        <Text style={styles.total}>{formatEuros(price.totalPrice)}</Text>
      </View>
      <Text style={styles.note}>
        Dont {formatEuros(price.platformFee)} de frais de service · {formatEuros(price.cleanerPayout)} reversés au prestataire.
        Empreinte bancaire simulée, débit à la fin de la mission.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 6 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  label: { color: colors.textMuted, fontSize: 14 },
  value: { color: colors.text, fontSize: 14, fontWeight: "600" },
  separator: { height: 1, backgroundColor: colors.border, marginVertical: spacing.xs },
  total: { color: colors.text, fontSize: 17, fontWeight: "800" },
  note: { color: colors.textMuted, fontSize: 12, marginTop: 2 },
});
