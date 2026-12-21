import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { QueryClient, type Query } from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";
import { ApiError } from "./http";

const DAY_MS = 86_400_000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Les événements temps réel tiennent le cache à jour : inutile de tout redemander à chaque écran.
      staleTime: 30_000,
      gcTime: DAY_MS,
      retry: (failures, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failures < 2,
    },
    mutations: { retry: false },
  },
});

/** Données relues au lancement, pour afficher les réservations avant même la réponse du serveur. */
const PERSISTED = new Set<unknown>(["bookings", "booking", "stats", "favorites"]);

export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "cleannow.cache", throttleTime: 2_000 });

export const persistOptions: Omit<PersistQueryClientOptions, "queryClient"> = {
  persister,
  maxAge: DAY_MS,
  buster: "v2",
  dehydrateOptions: {
    shouldDehydrateQuery: (query: Query) => query.state.status === "success" && PERSISTED.has(query.queryKey[0]),
  },
};

/** Efface toute donnée du compte, en mémoire et sur l'appareil. */
export async function clearCache(): Promise<void> {
  queryClient.clear();
  await persister.removeClient();
}
