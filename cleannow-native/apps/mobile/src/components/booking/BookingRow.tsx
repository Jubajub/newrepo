import { Pressable, View } from "react-native";
import { formatEuros, isActiveStatus, RECURRENCE_LABELS, type BookingSummaryDTO } from "@cleannow/shared";
import { formatDay, formatTime, plural } from "../../lib/format";
import { makeStyles, radius, space } from "../../theme";
import { Rating, Tag, Txt } from "../ui";
import { MessageCircle, Repeat, Search } from "../ui/icons";
import { StatusTag } from "./StatusTag";

interface BookingRowProps {
  booking: BookingSummaryDTO;
  /** Le client voit le prix et le prestataire ; le prestataire voit son gain et le client. */
  viewer: "client" | "cleaner";
  onPress: () => void;
  onRepeat?: () => void;
}

export function BookingRow({ booking: b, viewer, onPress, onRepeat }: BookingRowProps) {
  const styles = useStyles();
  const other = viewer === "client" ? b.cleanerName : b.clientName;
  const when = b.scheduledAt === null && isActiveStatus(b.status) ? "Maintenant" : `${formatDay(b.startsAt, true)}, ${formatTime(b.startsAt)}`;
  return (
    <View>
      <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
        <View style={styles.line}>
          <Txt variant="heading" style={styles.flex} numberOfLines={1}>{when}</Txt>
          <Txt variant="heading" tabular>{formatEuros(viewer === "client" ? b.totalPrice : b.cleanerPayout)}</Txt>
        </View>
        <Txt color="muted" numberOfLines={1}>{b.durationHours} h, {b.address}</Txt>
        <View style={styles.tags}>
          <StatusTag status={b.status} />
          {b.recurrence !== "NONE" ? <Tag icon={Repeat} label={RECURRENCE_LABELS[b.recurrence]} /> : null}
          {b.unreadMessages > 0 ? <Tag icon={MessageCircle} tone="sun" label={plural(b.unreadMessages, "message")} /> : null}
        </View>
        {other !== null || onRepeat ? (
          <View style={styles.line}>
            <Txt variant="smallStrong" numberOfLines={1} style={styles.shrink}>{other ?? "Sans prestataire"}</Txt>
            {b.rating !== null ? <Rating average={b.rating} /> : null}
          </View>
        ) : (
          <View style={styles.line}>
            <Search size={15} color={styles.icon.color} />
            <Txt variant="small" color="muted">Un prestataire va bientôt répondre</Txt>
          </View>
        )}
      </Pressable>
      {onRepeat ? (
        <Pressable onPress={onRepeat} accessibilityRole="button" style={styles.repeat} hitSlop={8}>
          <Txt variant="smallStrong" color="brandText">Refaire</Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { gap: space.sm, padding: space.lg, borderRadius: radius.md, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card },
  pressed: { backgroundColor: c.sunken },
  line: { flexDirection: "row", alignItems: "center", gap: space.sm },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  // Posé sur la carte et non dedans : un bouton ne peut pas en contenir un autre.
  repeat: { position: "absolute", right: space.lg, bottom: 11, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: c.brandSoft },
  icon: { color: c.muted },
}));
