import { create } from "zustand";

export type SocketStatus = "idle" | "connecting" | "connected" | "reconnecting" | "error";

interface ConnectionState {
  socketStatus: SocketStatus;
  lastError: string | null;
  setStatus: (status: SocketStatus, error?: string | null) => void;
}

export const useConnection = create<ConnectionState>()((set) => ({
  socketStatus: "idle",
  lastError: null,
  setStatus: (socketStatus, error = null) => set({ socketStatus, lastError: error }),
}));
