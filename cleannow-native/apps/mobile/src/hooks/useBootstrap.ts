import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { ApiError, errorMessage } from "../lib/http";
import { clearCache } from "../lib/queryClient";
import { loadTokens } from "../lib/secureStorage";
import { connectSocket, disconnectSocket } from "../lib/socket";
import { loadCachedUser, useSession } from "../store/session";

/**
 * Restaure la session. Avec un profil en cache, l'application s'ouvre tout de suite et vérifie
 * la session en arrière-plan ; sans profil, elle attend la réponse du serveur.
 */
async function restoreSession(): Promise<string | null> {
  const [tokens, cached] = await Promise.all([loadTokens(), loadCachedUser()]);
  if (!tokens) {
    useSession.setState({ status: "anonymous" });
    return null;
  }
  useSession.setState({ tokens, ...(cached ? { user: cached, status: "authenticated" } : {}) });
  try {
    useSession.getState().setUser(await api.me());
    useSession.setState({ status: "authenticated" });
    return null;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      await useSession.getState().signOut();
      await clearCache();
      return null;
    }
    return cached ? null : errorMessage(err);
  }
}

export function useBootstrap(): { error: string | null; retry: () => void } {
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const status = useSession((s) => s.status);

  useEffect(() => {
    void restoreSession().then(setError);
  }, [attempt]);

  useEffect(() => {
    if (status === "authenticated") connectSocket();
    else if (status === "anonymous") disconnectSocket();
  }, [status]);

  const retry = () => {
    setError(null);
    setAttempt((n) => n + 1);
  };
  return { error, retry };
}
