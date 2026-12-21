import { router } from "expo-router";
import { Pressable, ScrollView, View } from "react-native";
import { exclusivityMs, type CleanerCardDTO, type NearbyCleanerDTO } from "@cleannow/shared";
import { firstName, formatDistance } from "../../lib/format";
import { useOrderDraft } from "../../store/orderDraft";
import { makeStyles, radius, space, useColors } from "../../theme";
import { Avatar, Rating, Txt } from "../ui";
import { Heart, Users } from "../ui/icons";

interface CleanerPickerProps {
  nearby: NearbyCleanerDTO[];
  favorites: CleanerCardDTO[];
  immediate: boolean;
}

interface Candidate {
  id: string;
  name: string;
  ratingAvg: number;
  ratingCount: number;
  favorite: boolean;
  distanceKm: number | null;
}

/** Favoris d'abord, puis les plus proches. Pour une demande immédiate, seuls ceux en ligne sont proposés. */
function candidates({ nearby, favorites, immediate }: CleanerPickerProps): Candidate[] {
  const distances = new Map(nearby.map((c) => [c.userId, c.distanceKm]));
  const liked = favorites.filter((c) => !immediate || distances.has(c.userId));
  const likedIds = new Set(liked.map((c) => c.userId));
  return [...liked, ...nearby.filter((c) => !likedIds.has(c.userId))].map((c) => ({
    id: c.userId,
    name: c.fullName,
    ratingAvg: c.ratingAvg,
    ratingCount: c.ratingCount,
    favorite: likedIds.has(c.userId),
    distanceKm: distances.get(c.userId) ?? null,
  }));
}

export function CleanerPicker(props: CleanerPickerProps) {
  const styles = useStyles();
  const colors = useColors();
  const preferred = useOrderDraft((s) => s.preferred);
  const update = useOrderDraft((s) => s.update);
  const list = candidates(props);
  const delay = props.immediate ? `${exclusivityMs(true) / 1_000} secondes` : `${exclusivityMs(false) / 60_000} minutes`;

  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.cards} accessibilityRole="radiogroup">
        <Pressable
          onPress={() => update({ preferred: null })}
          accessibilityRole="radio"
          accessibilityState={{ checked: preferred === null }}
          style={[styles.card, preferred === null && styles.cardOn]}
        >
          <View style={[styles.anyone, preferred === null && styles.anyoneOn]}>
            <Users size={22} color={preferred === null ? colors.sunInk : colors.brandText} />
          </View>
          <Txt variant="smallStrong" center>Le premier disponible</Txt>
        </Pressable>
        {list.map((c) => (
          <Pressable
            key={c.id}
            onPress={() => update({ preferred: { id: c.id, name: c.name } })}
            accessibilityRole="radio"
            accessibilityLabel={c.name}
            accessibilityState={{ checked: preferred?.id === c.id }}
            style={[styles.card, preferred?.id === c.id && styles.cardOn]}
          >
            <View>
              <Avatar name={c.name} size={44} tone={preferred?.id === c.id ? "sun" : "brand"} />
              {c.favorite ? <Heart size={18} color={colors.danger} fill={colors.danger} style={styles.heart} /> : null}
            </View>
            <Txt variant="smallStrong" numberOfLines={1}>{firstName(c.name)}</Txt>
            <View style={styles.meta}>
              <Rating average={c.ratingAvg} />
              {c.distanceKm !== null ? <Txt variant="small" color="muted">{formatDistance(c.distanceKm)}</Txt> : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {preferred ? (
        <Txt variant="small" color="muted">
          {firstName(preferred.name)} aura {delay} pour répondre avant que la demande s'ouvre aux autres.{" "}
          <Txt variant="smallStrong" color="brandText" accessibilityRole="link" onPress={() => router.push(`/cleaner/${preferred.id}`)}>
            Voir sa fiche
          </Txt>
        </Txt>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: space.sm },
  bleed: { marginHorizontal: -space.lg, flexGrow: 0 },
  cards: { gap: space.sm, paddingHorizontal: space.lg },
  card: {
    width: 128,
    minHeight: 124,
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    padding: space.sm,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: c.line,
    backgroundColor: c.card,
  },
  cardOn: { borderColor: c.brandText, backgroundColor: c.brandSoft },
  anyone: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: c.brandSoft },
  anyoneOn: { backgroundColor: c.sun },
  meta: { flexDirection: "row", alignItems: "center", gap: 6 },
  heart: { position: "absolute", right: -5, bottom: -3 },
}));
