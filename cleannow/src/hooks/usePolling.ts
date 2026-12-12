"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, errorMessage } from "@/lib/api-client";

interface PollingState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  /** Statut HTTP de la dernière erreur (401 = session expirée). */
  errorStatus: number | null;
  refresh: () => Promise<void>;
  setData: (value: T) => void;
}

/**
 * Récupère une ressource puis la rafraîchit à intervalle régulier
 * (synchronisation « temps réel » légère, 3 s par défaut).
 * Les requêtes sont suspendues quand l'onglet est masqué.
 */
export function usePolling<T>(fetcher: (signal: AbortSignal) => Promise<T>, intervalMs = 3000, enabled = true): PollingState<T> {
  const [data, setDataState] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [loading, setLoading] = useState(enabled);
  const fetcherRef = useRef(fetcher);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    fetcherRef.current = fetcher;
  }, [fetcher]);

  const run = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const result = await fetcherRef.current(controller.signal);
      if (controller.signal.aborted) return;
      setDataState(result);
      setError(null);
      setErrorStatus(null);
    } catch (err) {
      if (controller.signal.aborted || (err instanceof DOMException && err.name === "AbortError")) return;
      setError(errorMessage(err));
      setErrorStatus(err instanceof ApiClientError ? err.status : null);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const kickoff = window.setTimeout(() => void run(), 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void run();
    }, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(kickoff);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      controllerRef.current?.abort();
    };
  }, [enabled, intervalMs, run]);

  const setData = useCallback((value: T) => setDataState(value), []);

  return { data, error, errorStatus, loading: enabled && loading, refresh: run, setData };
}
