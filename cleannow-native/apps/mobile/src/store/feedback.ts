import { create } from "zustand";

export type ToastTone = "info" | "success" | "danger" | "sun";

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
  action?: { label: string; onPress: () => void };
}

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface FeedbackState {
  toast: Toast | null;
  confirm: (ConfirmRequest & { resolve: (ok: boolean) => void }) | null;
}

export const useFeedback = create<FeedbackState>()(() => ({ toast: null, confirm: null }));

let nextId = 1;

export function showToast(toast: Omit<Toast, "id">): void {
  useFeedback.setState({ toast: { ...toast, id: nextId++ } });
}

export function hideToast(id: number): void {
  useFeedback.setState((s) => (s.toast?.id === id ? { toast: null } : s));
}

/** Ouvre une feuille de confirmation et attend la réponse. */
export function confirmAction(request: ConfirmRequest): Promise<boolean> {
  return new Promise((resolve) => useFeedback.setState({ confirm: { ...request, resolve } }));
}

export function answerConfirm(ok: boolean): void {
  useFeedback.getState().confirm?.resolve(ok);
  useFeedback.setState({ confirm: null });
}
