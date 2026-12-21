import { useEffect, useState } from "react";
import { Animated, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { NATIVE_DRIVER } from "../../lib/motion";
import { answerConfirm, hideToast, useFeedback, type Toast } from "../../store/feedback";
import { makeStyles, MAX_WIDTH, radius, space } from "../../theme";
import { Button } from "./Button";
import { Txt } from "./Txt";

const TOAST_MS = 5_000;

function ToastCard({ toast }: { toast: Toast }) {
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  const [enter] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.spring(enter, { toValue: 1, useNativeDriver: NATIVE_DRIVER, speed: 18, bounciness: 5 }).start();
    const timer = setTimeout(() => hideToast(toast.id), TOAST_MS);
    return () => clearTimeout(timer);
  }, [enter, toast.id]);

  const { tone, title, message, action } = toast;
  const ink = tone === "sun" ? "sunInk" : "bg";
  const press = () => {
    hideToast(toast.id);
    action?.onPress();
  };
  const translateY = enter.interpolate({ inputRange: [0, 1], outputRange: [-120, 0] });
  return (
    <Animated.View style={[styles.toastWrap, { top: top + space.sm, opacity: enter, transform: [{ translateY }] }]} pointerEvents="box-none">
      <Pressable onPress={press} style={[styles.toast, tone === "sun" && styles.toastSun]} accessibilityRole="alert">
        <View style={[styles.mark, styles[`mark_${tone}`]]} />
        <View style={styles.flex}>
          <Txt variant="strong" color={ink}>{title}</Txt>
          {message ? <Txt variant="small" color={ink} numberOfLines={3}>{message}</Txt> : null}
        </View>
        {action ? <Txt variant="smallStrong" color={ink} style={styles.action}>{action.label}</Txt> : null}
      </Pressable>
    </Animated.View>
  );
}

function ConfirmSheet() {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const request = useFeedback((s) => s.confirm);
  if (!request) return null;
  const { title, message, confirmLabel, cancelLabel = "Annuler", destructive = false } = request;
  return (
    <Modal transparent animationType="fade" onRequestClose={() => answerConfirm(false)}>
      <Pressable style={styles.scrim} onPress={() => answerConfirm(false)} accessibilityLabel="Fermer">
        <Pressable style={[styles.sheet, { paddingBottom: bottom + space.xl }]} accessible={false}>
          <Txt variant="title">{title}</Txt>
          <Txt color="muted" style={styles.sheetText}>{message}</Txt>
          <Button title={confirmLabel} variant={destructive ? "danger" : "primary"} onPress={() => answerConfirm(true)} />
          <Button title={cancelLabel} variant="ghost" onPress={() => answerConfirm(false)} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function FeedbackHost() {
  const toast = useFeedback((s) => s.toast);
  return (
    <>
      {toast ? <ToastCard key={toast.id} toast={toast} /> : null}
      <ConfirmSheet />
    </>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  toastWrap: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: space.md },
  toast: {
    width: "100%",
    maxWidth: MAX_WIDTH - 2 * space.md,
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    backgroundColor: c.ink,
    boxShadow: "0 8px 24px rgba(10,12,30,0.3)",
  },
  toastSun: { backgroundColor: c.sun },
  mark: { width: 10, height: 10, borderRadius: radius.pill },
  mark_info: { backgroundColor: "#8F9BFF" },
  mark_success: { backgroundColor: "#4CC38A" },
  mark_danger: { backgroundColor: "#FF6B78" },
  mark_sun: { backgroundColor: c.sunInk },
  action: { textDecorationLine: "underline" },
  scrim: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: c.scrim },
  sheet: {
    width: "100%",
    maxWidth: MAX_WIDTH,
    gap: space.md,
    padding: space.xl,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: c.bg,
  },
  sheetText: { marginBottom: space.sm },
}));
