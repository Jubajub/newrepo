import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCreateReview } from "../../hooks/queries";
import { errorMessage } from "../../lib/http";
import { showToast } from "../../store/feedback";
import { makeStyles, MAX_WIDTH, radius, space, useColors } from "../../theme";
import { Button, Field, Txt } from "../ui";
import { Star } from "../ui/icons";

const WORDS = ["À éviter", "Décevant", "Correct", "Très bien", "Impeccable"];

export function ReviewSheet({ bookingId, cleanerName, onClose }: { bookingId: string; cleanerName: string; onClose: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const review = useCreateReview(bookingId);

  const send = () =>
    review.mutate(
      { bookingId, rating, comment },
      {
        onSuccess: () => {
          onClose();
          showToast({ tone: "success", title: "Merci pour votre avis" });
        },
      },
    );

  return (
    <Modal transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.scrim}>
        <View style={styles.width}>
          <Pressable style={styles.outside} onPress={onClose} accessibilityLabel="Fermer" />
          <View style={[styles.sheet, { paddingBottom: bottom + space.xl }]}>
            <Txt variant="title">Comment s'est passé le ménage avec {cleanerName} ?</Txt>
            <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Note">
              {WORDS.map((word, i) => (
                <Pressable key={word} onPress={() => setRating(i + 1)} accessibilityRole="radio" accessibilityLabel={`${i + 1} sur 5, ${word}`} accessibilityState={{ checked: rating === i + 1 }} hitSlop={4}>
                  <Star size={42} color={i < rating ? colors.sun : colors.faint} fill={i < rating ? colors.sun : "none"} strokeWidth={1.8} />
                </Pressable>
              ))}
            </View>
            <Txt variant="strong" center color="muted">{WORDS[rating - 1] ?? "Touchez une étoile"}</Txt>
            <Field label="Un mot sur la prestation (facultatif)" value={comment} onChangeText={setComment} multiline maxLength={500} />
            {review.error ? <Txt variant="small" color="danger">{errorMessage(review.error)}</Txt> : null}
            <Button title="Publier mon avis" onPress={send} disabled={rating === 0} loading={review.isPending} />
            <Button title="Plus tard" variant="ghost" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((c) => ({
  scrim: { flex: 1, alignItems: "center", backgroundColor: c.scrim },
  width: { flex: 1, width: "100%", maxWidth: MAX_WIDTH },
  outside: { flex: 1 },
  sheet: { gap: space.md, padding: space.xl, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, backgroundColor: c.bg },
  stars: { flexDirection: "row", justifyContent: "center", gap: space.sm, paddingVertical: space.sm },
}));
