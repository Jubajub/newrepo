import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import type { AuthResponse, AuthTokens, UserDTO } from "@cleannow/shared";
import { clearTokens, saveTokens } from "../lib/secureStorage";

export type SessionStatus = "loading" | "authenticated" | "anonymous";

const USER_KEY = "cleannow.user";

interface SessionState {
  status: SessionStatus;
  user: UserDTO | null;
  tokens: AuthTokens | null;
  signIn: (auth: AuthResponse) => Promise<void>;
  setTokens: (tokens: AuthTokens) => Promise<void>;
  setUser: (user: UserDTO) => void;
  signOut: () => Promise<void>;
}

/** Les jetons vont dans le trousseau sécurisé ; le profil, non sensible, dans le stockage courant. */
export const useSession = create<SessionState>()((set) => ({
  status: "loading",
  user: null,
  tokens: null,
  signIn: async ({ user, accessToken, refreshToken }) => {
    const tokens = { accessToken, refreshToken };
    await Promise.all([saveTokens(tokens), AsyncStorage.setItem(USER_KEY, JSON.stringify(user))]);
    set({ status: "authenticated", user, tokens });
  },
  setTokens: async (tokens) => {
    set({ tokens });
    await saveTokens(tokens);
  },
  setUser: (user) => {
    set({ user });
    void AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  signOut: async () => {
    set({ status: "anonymous", user: null, tokens: null });
    await Promise.all([clearTokens(), AsyncStorage.removeItem(USER_KEY)]);
  },
}));

/** Profil de la dernière session : permet d'ouvrir l'application sans attendre le réseau. */
export async function loadCachedUser(): Promise<UserDTO | null> {
  const raw = await AsyncStorage.getItem(USER_KEY);
  return raw ? (JSON.parse(raw) as UserDTO) : null;
}
