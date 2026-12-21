import { router } from "expo-router";
import { Linking, Pressable, View } from "react-native";
import type { BookingPartyDTO } from "@cleannow/shared";
import { firstName } from "../../lib/format";
import { makeStyles, radius, space } from "../../theme";
import { Avatar, IconButton, PersonName, Rating, Txt } from "../ui";
import { MessageCircle, Phone } from "../ui/icons";

interface PersonCardProps {
  person: BookingPartyDTO;
  bookingId: string;
  /** Messagerie et téléphone, disponibles pendant la mission. */
  reachable: boolean;
  unread: number;
  onPress?: () => void;
}

export function PersonCard({ person, bookingId, reachable, unread, onPress }: PersonCardProps) {
  const styles = useStyles();
  const { fullName, phone, ratingAvg, verified } = person;
  return (
    <View style={styles.card}>
      <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined} style={styles.identity}>
        <Avatar name={fullName} />
        <View style={styles.flex}>
          <PersonName name={fullName} verified={verified} />
          {ratingAvg !== null ? <Rating average={ratingAvg} /> : <Txt variant="small" color="muted">Client</Txt>}
        </View>
      </Pressable>
      {reachable ? (
        <>
          <IconButton icon={Phone} label={`Appeler ${firstName(fullName)}`} color="brandText" onPress={() => void Linking.openURL(`tel:${phone.replace(/[^+\d]/g, "")}`)} />
          <IconButton icon={MessageCircle} label={`Écrire à ${firstName(fullName)}`} tone="brand" badge={unread} onPress={() => router.push(`/chat/${bookingId}`)} />
        </>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: { flexDirection: "row", alignItems: "center", gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.sunken },
  identity: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md },
  flex: { flex: 1 },
}));
