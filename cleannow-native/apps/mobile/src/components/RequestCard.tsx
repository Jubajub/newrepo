import { StyleSheet, Text, View } from "react-native";
import { Calendar, Clock, MapPin, Navigation } from "lucide-react-native";
import { describeOptions, formatEuros, type AvailableBookingDTO } from "@cleannow/shared";
import { formatDateTime, formatDistance } from "../lib/format";
import { colors, radius, shadow, spacing } from "../theme";
import { Button } from "./ui";

interface RequestCardProps {
  request: AvailableBookingDTO;
  accepting: boolean;
  disabled: boolean;
  onAccept: () => void;
}

export function RequestCard({ request, accepting, disabled, onAccept }: RequestCardProps) {
  const options = describeOptions(request.options);
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={styles.distance}>
          <Navigation size={16} color={colors.primaryDark} />
          <Text style={styles.distanceText}>{formatDistance(request.distanceKm)}</Text>
        </View>
        <View style={styles.gain}>
          <Text style={styles.gainLabel}>Gain net</Text>
          <Text style={styles.gainValue}>{formatEuros(request.cleanerPayout)}</Text>
        </View>
      </View>
      <View style={styles.line}>
        <MapPin size={15} color={colors.textMuted} />
        <Text style={styles.text} numberOfLines={2}>{request.address}</Text>
      </View>
      <View style={styles.metaRow}>
        <View style={styles.line}>
          <Clock size={15} color={colors.textMuted} />
          <Text style={styles.text}>{request.durationHours} h</Text>
        </View>
        <View style={styles.line}>
          <Calendar size={15} color={colors.textMuted} />
          <Text style={styles.text}>{request.scheduledAt ? formatDateTime(request.scheduledAt) : "Immédiat"}</Text>
        </View>
      </View>
      {options.length > 0 ? (
        <View style={styles.tags}>
          {options.map((o) => (
            <View key={o} style={styles.tag}>
              <Text style={styles.tagText}>{o}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Button title="Accepter" onPress={onAccept} loading={accepting} disabled={disabled} size="lg" />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md, ...shadow },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  distance: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill },
  distanceText: { color: colors.primaryDark, fontWeight: "800" },
  gain: { alignItems: "flex-end" },
  gainLabel: { fontSize: 12, color: colors.textMuted },
  gainValue: { fontSize: 22, fontWeight: "800", color: colors.text },
  line: { flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 1 },
  metaRow: { flexDirection: "row", gap: spacing.lg },
  text: { color: colors.text, fontSize: 14, flexShrink: 1 },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tag: { backgroundColor: colors.infoSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  tagText: { color: colors.info, fontSize: 12, fontWeight: "700" },
});
