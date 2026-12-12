import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { AuthTokens } from "@cleannow/shared";

const ACCESS_KEY = "cleannow.accessToken";
const REFRESH_KEY = "cleannow.refreshToken";

/** SecureStore (Keychain / Keystore) sur mobile ; localStorage pour la version web de démonstration. */
const storage = {
  get: (key: string): Promise<string | null> =>
    Platform.OS === "web" ? Promise.resolve(globalThis.localStorage?.getItem(key) ?? null) : SecureStore.getItemAsync(key),
  set: (key: string, value: string): Promise<void> => {
    if (Platform.OS !== "web") return SecureStore.setItemAsync(key, value);
    globalThis.localStorage?.setItem(key, value);
    return Promise.resolve();
  },
  remove: (key: string): Promise<void> => {
    if (Platform.OS !== "web") return SecureStore.deleteItemAsync(key);
    globalThis.localStorage?.removeItem(key);
    return Promise.resolve();
  },
};

export async function saveTokens(tokens: AuthTokens): Promise<void> {
  await Promise.all([storage.set(ACCESS_KEY, tokens.accessToken), storage.set(REFRESH_KEY, tokens.refreshToken)]);
}

export async function loadTokens(): Promise<AuthTokens | null> {
  const [accessToken, refreshToken] = await Promise.all([storage.get(ACCESS_KEY), storage.get(REFRESH_KEY)]);
  return accessToken && refreshToken ? { accessToken, refreshToken } : null;
}

export async function clearTokens(): Promise<void> {
  await Promise.all([storage.remove(ACCESS_KEY), storage.remove(REFRESH_KEY)]);
}
