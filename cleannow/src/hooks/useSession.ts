"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, ApiClientError, errorMessage } from "@/lib/api-client";
import type { MeDTO } from "@/lib/dto";
import type { Space } from "@/lib/session-token";

/** Charge l'utilisateur de l'espace courant ; redirige vers /login sinon. */
export function useSession(space: Space) {
  const router = useRouter();
  const [me, setMe] = useState<MeDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setMe(await apiFetch<MeDTO>("/api/auth/me", { space }));
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        router.replace("/login");
        return;
      }
      setError(errorMessage(err));
    }
  }, [router, space]);

  useEffect(() => {
    const t = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(t);
  }, [load]);

  const logout = useCallback(async () => {
    try {
      await apiFetch<{ success: boolean }>("/api/auth/logout", { method: "POST", space });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }, [router, space]);

  return { me, error, retry: load, logout };
}
