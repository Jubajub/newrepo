import { create } from "zustand";
import type { AuthResponse, AuthTokens, UserDTO } from "@cleannow/shared";
import { clearTokens, saveTokens } from "../lib/secureStorage";

export type SessionStatus = "loading" | "authenticated" | "anonymous";

interface SessionState {
  status: SessionStatus;
  user: UserDTO | null;
  tokens: AuthTokens | null;
  signIn: (auth: AuthResponse) => Promise<void>;
  setTokens: (tokens: AuthTokens) => Promise<void>;
  setUser: (user: UserDTO) => void;
  restore: (tokens: AuthTokens, user: UserDTO) => void;
  signOut: () => Promise<void>;
  markAnonymous: () => void;
}

export const useSession = create<SessionState>()((set) => ({
  status: "loading",
  user: null,
  tokens: null,
  signIn: async (auth) => {
    const tokens = { accessToken: auth.accessToken, refreshToken: auth.refreshToken };
    await saveTokens(tokens);
    set({ status: "authenticated", user: auth.user, tokens });
  },
  setTokens: async (tokens) => {
    await saveTokens(tokens);
    set({ tokens });
  },
  setUser: (user) => set({ user }),
  restore: (tokens, user) => set({ status: "authenticated", tokens, user }),
  signOut: async () => {
    await clearTokens();
    set({ status: "anonymous", user: null, tokens: null });
  },
  markAnonymous: () => set({ status: "anonymous", user: null, tokens: null }),
}));

/** Accès hors React (client HTTP, socket). */
export const sessionStore = useSession;
