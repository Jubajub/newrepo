import Constants from "expo-constants";
import { Platform } from "react-native";

const API_PORT = 4000;

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, "");
}

/**
 * Résout l'URL de l'API selon la plateforme :
 * 1. EXPO_PUBLIC_API_URL si renseignée (prioritaire, ex. IP LAN pour un vrai smartphone) ;
 * 2. Expo Go / dev client : IP de la machine qui sert le bundle (hostUri), port 4000 ;
 * 3. Émulateur Android : 10.0.2.2 (alias de la machine hôte) ;
 * 4. Simulateur iOS / web : localhost.
 */
export function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv && fromEnv.trim().length > 0) return stripTrailingSlash(fromEnv.trim());

  const hostUri = Constants.expoConfig?.hostUri ?? "";
  const host = hostUri.split(":")[0] ?? "";
  const isLoopback = host === "" || host === "localhost" || host === "127.0.0.1";
  if (!isLoopback) return `http://${host}:${API_PORT}`;

  if (Platform.OS === "android") return `http://10.0.2.2:${API_PORT}`;
  return `http://localhost:${API_PORT}`;
}

export const API_URL = resolveApiUrl();
export const REQUEST_TIMEOUT_MS = 15_000;

/** Position par défaut (centre de Nice) si la géolocalisation est refusée. */
export const DEFAULT_LOCATION = { lat: 43.7009, lng: 7.2683 } as const;
