import { StyleSheet, Text, View } from "react-native";
import { BOOKING_STATUS_LABELS, type BookingStatus } from "@cleannow/shared";
import { colors, radius } from "../theme";

const PALETTE: Record<BookingStatus, { bg: string; fg: string }> = {
  PENDING: { bg: colors.warningSoft, fg: colors.warning },
  ACCEPTED: { bg: colors.infoSoft, fg: colors.info },
  ON_THE_WAY: { bg: colors.infoSoft, fg: colors.info },
  IN_PROGRESS: { bg: colors.primarySoft, fg: colors.primaryDark },
  COMPLETED: { bg: colors.primarySoft, fg: colors.primaryDark },
  CANCELLED: { bg: colors.dangerSoft, fg: colors.danger },
};

export function StatusBadge({ status }: { status: BookingStatus }) {
  const p = PALETTE[status];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]}>
      <Text style={[styles.text, { color: p.fg }]}>{BOOKING_STATUS_LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  text: { fontSize: 12, fontWeight: "700" },
});
