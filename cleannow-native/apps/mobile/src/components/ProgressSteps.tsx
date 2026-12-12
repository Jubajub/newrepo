import { StyleSheet, Text, View } from "react-native";
import { BOOKING_PROGRESS_STEPS, type BookingStatus } from "@cleannow/shared";
import { colors, spacing } from "../theme";

const SHORT_LABELS: Record<BookingStatus, string> = {
  PENDING: "Recherche",
  ACCEPTED: "Acceptée",
  ON_THE_WAY: "En route",
  IN_PROGRESS: "Ménage",
  COMPLETED: "Terminée",
  CANCELLED: "Annulée",
};

/** Barre de progression des statuts d'une réservation. */
export function ProgressSteps({ status }: { status: BookingStatus }) {
  if (status === "CANCELLED") {
    return (
      <View style={styles.cancelled}>
        <Text style={styles.cancelledText}>Réservation annulée</Text>
      </View>
    );
  }
  const currentIndex = BOOKING_PROGRESS_STEPS.indexOf(status);
  return (
    <View style={styles.row}>
      {BOOKING_PROGRESS_STEPS.map((step, index) => {
        const done = index <= currentIndex;
        return (
          <View key={step} style={styles.step}>
            <View style={styles.trackRow}>
              <View style={[styles.line, index === 0 && styles.invisible, index <= currentIndex && styles.lineDone]} />
              <View style={[styles.dot, done && styles.dotDone, index === currentIndex && styles.dotCurrent]} />
              <View
                style={[
                  styles.line,
                  index === BOOKING_PROGRESS_STEPS.length - 1 && styles.invisible,
                  index < currentIndex && styles.lineDone,
                ]}
              />
            </View>
            <Text style={[styles.label, done && styles.labelDone]} numberOfLines={1}>
              {SHORT_LABELS[step]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row" },
  step: { flex: 1, alignItems: "center", gap: 6 },
  trackRow: { flexDirection: "row", alignItems: "center", width: "100%" },
  line: { flex: 1, height: 3, backgroundColor: colors.border },
  lineDone: { backgroundColor: colors.primary },
  invisible: { opacity: 0 },
  dot: { width: 14, height: 14, borderRadius: 7, backgroundColor: colors.border },
  dotDone: { backgroundColor: colors.primary },
  dotCurrent: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: colors.primarySoft },
  label: { fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  labelDone: { color: colors.primaryDark },
  cancelled: { backgroundColor: colors.dangerSoft, padding: spacing.md, borderRadius: 10, alignItems: "center" },
  cancelledText: { color: colors.danger, fontWeight: "700" },
});
