import { create } from "zustand";

export type SocketStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";

interface ConnectionState {
  status: SocketStatus;
  message: string | null;
  setStatus: (status: SocketStatus, message?: string | null) => void;
}

export const useConnection = create<ConnectionState>()((set) => ({
  status: "idle",
  message: null,
  setStatus: (status, message = null) => set({ status, message }),
}));
