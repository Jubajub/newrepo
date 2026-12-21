import { View } from "react-native";
import type { ReviewDTO } from "@cleannow/shared";
import { formatDay } from "../../lib/format";
import { makeStyles, space } from "../../theme";
import { Rating, Txt } from "../ui";

export function Reviews({ reviews }: { reviews: ReviewDTO[] }) {
  const styles = useStyles();
  if (reviews.length === 0) return <Txt color="muted">Pas encore d'avis.</Txt>;
  return (
    <View>
      {reviews.map((r, i) => (
        <View key={r.id} style={[styles.review, i > 0 && styles.separator]}>
          <View style={styles.line}>
            <Txt variant="strong" numberOfLines={1} style={styles.shrink}>{r.authorName}</Txt>
            <Rating average={r.rating} />
            <Txt variant="small" color="muted" style={styles.date}>{formatDay(r.createdAt, true)}</Txt>
          </View>
          {r.comment ? <Txt color="muted">{r.comment}</Txt> : null}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  review: { gap: 4, paddingVertical: space.md },
  separator: { borderTopWidth: 1, borderTopColor: c.line },
  line: { flexDirection: "row", alignItems: "center", gap: space.sm },
  shrink: { flexShrink: 1 },
  date: { flex: 1, textAlign: "right" },
}));
