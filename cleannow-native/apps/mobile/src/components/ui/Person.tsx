import { View } from "react-native";
import { initials } from "../../lib/format";
import { makeStyles, radius, useColors } from "../../theme";
import { BadgeCheck, Star } from "./icons";
import { formatRating } from "../../lib/format";
import { Txt } from "./Txt";

export function Avatar({ name, size = 48, tone = "brand" }: { name: string; size?: number; tone?: "brand" | "sun" }) {
  const styles = useStyles();
  return (
    <View style={[styles.avatar, styles[tone], { width: size, height: size }]}>
      <Txt variant="strong" color={tone === "sun" ? "sunInk" : "brandText"} style={{ fontSize: size * 0.36, lineHeight: size * 0.46 }}>
        {initials(name)}
      </Txt>
    </View>
  );
}

/** Note moyenne et nombre d'avis, sans étoile vide pour un nouveau prestataire. */
export function Rating({ average, count }: { average: number; count?: number }) {
  const styles = useStyles();
  const colors = useColors();
  if (count === 0 || average === 0) return <Txt variant="small" color="muted">Nouveau</Txt>;
  return (
    <View style={styles.row}>
      <Star size={14} color={colors.sun} fill={colors.sun} />
      <Txt variant="smallStrong" tabular>{formatRating(average)}</Txt>
      {count !== undefined ? <Txt variant="small" color="muted">({count})</Txt> : null}
    </View>
  );
}

export function PersonName({ name, verified = false }: { name: string; verified?: boolean }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Txt variant="strong" numberOfLines={1} style={styles.shrink}>{name}</Txt>
      {verified ? <BadgeCheck size={17} color={colors.brandText} aria-label="Profil vérifié" /> : null}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  avatar: { borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  brand: { backgroundColor: c.brandSoft },
  sun: { backgroundColor: c.sun },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  shrink: { flexShrink: 1 },
}));
