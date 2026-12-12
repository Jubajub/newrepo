import { useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { createReviewSchema } from "@cleannow/shared";
import { colors, radius, spacing } from "../theme";
import { StarRating } from "./StarRating";
import { Button, InlineNotice } from "./ui";

interface ReviewModalProps {
  visible: boolean;
  bookingId: string;
  cleanerName: string;
  submitting: boolean;
  error: string | null;
  onSubmit: (input: { bookingId: string; rating: number; comment: string }) => void;
  onClose: () => void;
}

export function ReviewModal({ visible, bookingId, cleanerName, submitting, error, onSubmit, onClose }: ReviewModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [localError, setLocalError] = useState<string | null>(null);

  const submit = () => {
    const parsed = createReviewSchema.safeParse({ bookingId, rating, comment });
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0]?.message ?? "Avis invalide.");
      return;
    }
    setLocalError(null);
    onSubmit(parsed.data);
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Mission terminée 🎉</Text>
          <Text style={styles.subtitle}>Comment s'est passé le ménage avec {cleanerName} ?</Text>
          <View style={styles.center}>
            <StarRating value={rating} onChange={setRating} size={40} />
          </View>
          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder="Un commentaire (facultatif)"
            placeholderTextColor={colors.textMuted}
            multiline
            maxLength={500}
            style={styles.input}
          />
          {localError ?? error ? <InlineNotice tone="danger" message={localError ?? error ?? ""} /> : null}
          <Button title="Envoyer mon avis" onPress={submit} loading={submitting} size="lg" />
          <Button title="Plus tard" variant="ghost" onPress={onClose} disabled={submitting} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15,23,42,0.45)" },
  sheet: { backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: spacing.xl, gap: spacing.md },
  title: { fontSize: 22, fontWeight: "800", color: colors.text, textAlign: "center" },
  subtitle: { fontSize: 15, color: colors.textMuted, textAlign: "center" },
  center: { alignItems: "center", paddingVertical: spacing.sm },
  input: {
    minHeight: 90,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: "top",
  },
});
