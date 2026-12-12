import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";
import { ApiError, errorMessage } from "../lib/http";
import { loadTokens } from "../lib/secureStorage";
import { connectSocket, disconnectSocket } from "../lib/socket";
import { useSession } from "../store/session";

/** Restaure la session depuis SecureStore au démarrage, puis gère le cycle de vie du socket. */
export function useBootstrap(): { error: string | null; retry: () => void } {
  const [error, setError] = useState<string | null>(null);
  const status = useSession((s) => s.status);

  const run = useCallback(async () => {
    setError(null);
    const tokens = await loadTokens();
    if (!tokens) {
      useSession.getState().markAnonymous();
      return;
    }
    useSession.setState({ tokens });
    try {
      const user = await api.me();
      const fresh = useSession.getState().tokens ?? tokens;
      useSession.getState().restore(fresh, user);
    } catch (err) {
      if (err instanceof ApiError && err.isNetwork) {
        setError(errorMessage(err));
        return;
      }
      await useSession.getState().signOut();
    }
  }, []);

  useEffect(() => {
    void run();
  }, [run]);

  useEffect(() => {
    if (status === "authenticated") connectSocket();
    else if (status === "anonymous") disconnectSocket();
  }, [status]);

  return { error, retry: () => void run() };
}
