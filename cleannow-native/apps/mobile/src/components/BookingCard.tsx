import { Pressable, StyleSheet, Text, View } from "react-native";
import { Calendar, ChevronDown, MapPin } from "lucide-react-native";
import { describeOptions, formatEuros, type BookingDTO } from "@cleannow/shared";
import { formatDateTime } from "../lib/format";
import { colors, radius, shadow, spacing } from "../theme";
import { StatusBadge } from "./StatusBadge";

interface BookingCardProps {
  booking: BookingDTO;
  perspective: "client" | "cleaner";
  onPress?: () => void;
}

export function BookingCard({ booking, perspective, onPress }: BookingCardProps) {
  const counterpart = perspective === "client" ? booking.cleaner?.fullName : booking.client.fullName;
  const amount = perspective === "client" ? booking.totalPrice : booking.cleanerPayout;
  const options = describeOptions(booking.options);
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.9 }]}>
      <View style={styles.header}>
        <StatusBadge status={booking.status} />
        <Text style={styles.amount}>{formatEuros(amount)}</Text>
      </View>
      <View style={styles.line}>
        <MapPin size={15} color={colors.textMuted} />
        <Text style={styles.text} numberOfLines={1}>{booking.address}</Text>
      </View>
      <View style={styles.line}>
        <Calendar size={15} color={colors.textMuted} />
        <Text style={styles.text}>
          {formatDateTime(booking.scheduledAt ?? booking.createdAt)} · {booking.durationHours} h
          {booking.scheduledAt ? "" : " · immédiat"}
        </Text>
      </View>
      {options.length > 0 ? <Text style={styles.options}>{options.join(" · ")}</Text> : null}
      <View style={styles.footer}>
        <Text style={styles.muted}>
          {perspective === "client"
            ? counterpart ? `Prestataire : ${counterpart}` : "En attente d'un prestataire"
            : `Client : ${counterpart ?? ""}`}
        </Text>
        {booking.review ? <Text style={styles.muted}>★ {booking.review.rating}/5</Text> : null}
        {onPress ? <ChevronDown size={16} color={colors.textMuted} style={{ transform: [{ rotate: "-90deg" }] }} /> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: 8, ...shadow },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  amount: { fontSize: 17, fontWeight: "800", color: colors.text },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  text: { color: colors.text, fontSize: 14, flex: 1 },
  options: { color: colors.primaryDark, fontSize: 13, fontWeight: "600" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  muted: { color: colors.textMuted, fontSize: 13 },
});
