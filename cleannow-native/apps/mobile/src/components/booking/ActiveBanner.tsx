import { router } from "expo-router";
import { Pressable, View } from "react-native";
import { estimateEtaMinutes, haversineKm, type BookingSummaryDTO } from "@cleannow/shared";
import { useBookingRoom } from "../../hooks/useRealtime";
import { firstName, formatDay, formatTime } from "../../lib/format";
import { useLive } from "../../store/live";
import { makeStyles, space, useColors } from "../../theme";
import { Txt } from "../ui";
import { ChevronRight } from "../ui/icons";

function headline(b: BookingSummaryDTO, etaMinutes: number | null): string {
  const name = b.cleanerName ? firstName(b.cleanerName) : "Votre prestataire";
  switch (b.status) {
    case "ON_THE_WAY":
      return etaMinutes === null ? `${name} est en route` : `${name} arrive dans ${etaMinutes} min`;
    case "IN_PROGRESS":
      return `${name} fait le ménage`;
    case "ACCEPTED":
      return b.scheduledAt ? `${name}, ${formatDay(b.startsAt).toLowerCase()} à ${formatTime(b.startsAt)}` : `${name} se prépare`;
    default:
      return "Recherche d'un prestataire";
  }
}

/** Réservation la plus proche, toujours accessible depuis l'écran de commande. */
export function ActiveBanner({ booking }: { booking: BookingSummaryDTO }) {
  const styles = useStyles();
  const colors = useColors();
  useBookingRoom(booking.id, booking.status);
  const eta = useLive((s) => {
    const position = s.positions[booking.id];
    return position ? estimateEtaMinutes(haversineKm(position, booking)) : null;
  });
  return (
    <Pressable onPress={() => router.push(`/booking/${booking.id}`)} accessibilityRole="button" style={({ pressed }) => [styles.banner, pressed && styles.pressed]}>
      <View style={styles.flex}>
        <Txt variant="strong" color="brandInk">{headline(booking, eta)}</Txt>
        <Txt variant="small" color="brandInk" numberOfLines={1}>{booking.address}</Txt>
      </View>
      <Txt variant="smallStrong" color="brandInk">Suivre</Txt>
      <ChevronRight size={20} color={colors.brandInk} />
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  banner: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.lg, backgroundColor: c.brand },
  pressed: { opacity: 0.85 },
}));
