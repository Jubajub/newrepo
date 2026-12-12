import { Alert, Platform } from "react-native";

/** Message d'information (Alert natif, window.alert sur web). */
export function notify(title: string, message: string): void {
  if (Platform.OS === "web") globalThis.alert?.(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}

/** Demande de confirmation (Alert natif, window.confirm sur web). */
export function confirmAction(options: {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
}): void {
  if (Platform.OS === "web") {
    if (globalThis.confirm?.(`${options.title}\n\n${options.message}`)) options.onConfirm();
    return;
  }
  Alert.alert(options.title, options.message, [
    { text: options.cancelLabel ?? "Annuler", style: "cancel" },
    { text: options.confirmLabel, style: options.destructive ? "destructive" : "default", onPress: options.onConfirm },
  ]);
}
