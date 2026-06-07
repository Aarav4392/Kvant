import { Alert, Platform } from "react-native";

/**
 * Cross-platform confirm. On web, falls back to window.confirm
 * (since react-native-web's Alert.alert button callbacks are unreliable).
 */
export function confirmAction(opts: {
  title: string;
  message?: string;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
}) {
  const { title, message, confirmText = "OK", cancelText = "Cancel", destructive, onConfirm } = opts;

  if (Platform.OS === "web") {
    const ok = typeof window !== "undefined" && window.confirm
      ? window.confirm(`${title}${message ? "\n\n" + message : ""}`)
      : true;
    if (ok) onConfirm();
    return;
  }

  Alert.alert(title, message, [
    { text: cancelText, style: "cancel" },
    {
      text: confirmText,
      style: destructive ? "destructive" : "default",
      onPress: () => {
        onConfirm();
      },
    },
  ]);
}
