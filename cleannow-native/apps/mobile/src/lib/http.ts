import type { ApiErrorBody, AuthResponse } from "@cleannow/shared";
import { API_URL, REQUEST_TIMEOUT_MS } from "../config/api";
import { sessionStore } from "../store/session";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code: string,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}

const NETWORK_MESSAGE =
  "Impossible de joindre le serveur CleanNow. Vérifiez votre connexion et que l'API est lancée (" + API_URL + ").";

function isApiErrorBody(value: unknown): value is ApiErrorBody {
  if (typeof value !== "object" || value === null || !("error" in value)) return false;
  const err: unknown = value.error;
  return typeof err === "object" && err !== null && "message" in err && typeof err.message === "string";
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error && err.message.length > 0) return err.message;
  return "Une erreur inattendue est survenue.";
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  auth?: boolean;
}

async function rawRequest(path: string, options: RequestOptions, accessToken: string | null): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    return await fetch(API_URL + path, {
      method: options.method ?? "GET",
      headers: {
        Accept: "application/json",
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller.signal,
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    throw new ApiError(aborted ? "Le serveur met trop de temps à répondre. Réessayez." : NETWORK_MESSAGE, 0, "NETWORK");
  } finally {
    clearTimeout(timer);
  }
}

async function parseBody(res: Response): Promise<unknown> {
  const text = await res.text();
  if (text.length === 0) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return parsed;
  } catch {
    return text;
  }
}

let refreshInFlight: Promise<string | null> | null = null;

/** Renouvelle l'accessToken une seule fois même si plusieurs requêtes échouent en parallèle. */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  const refreshToken = sessionStore.getState().tokens?.refreshToken;
  if (!refreshToken) return Promise.resolve(null);
  refreshInFlight = (async () => {
    try {
      const res = await rawRequest("/api/auth/refresh", { method: "POST", body: { refreshToken } }, null);
      if (!res.ok) return null;
      const data = (await parseBody(res)) as AuthResponse;
      await sessionStore.getState().setTokens({ accessToken: data.accessToken, refreshToken: data.refreshToken });
      sessionStore.getState().setUser(data.user);
      return data.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

/**
 * Requête typée vers l'API. Le contrat de réponse est garanti par les types partagés (@cleannow/shared).
 * En cas de 401, tente un rafraîchissement de jeton puis rejoue la requête une fois.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const useAuth = options.auth ?? true;
  const token = useAuth ? (sessionStore.getState().tokens?.accessToken ?? null) : null;
  let res = await rawRequest(path, options, token);

  if (res.status === 401 && useAuth && token) {
    const fresh = await refreshAccessToken();
    if (fresh) {
      res = await rawRequest(path, options, fresh);
    } else {
      await sessionStore.getState().signOut();
      throw new ApiError("Votre session a expiré. Veuillez vous reconnecter.", 401, "UNAUTHORIZED");
    }
  }

  const body = await parseBody(res);
  if (!res.ok) {
    if (isApiErrorBody(body)) throw new ApiError(body.error.message, res.status, body.error.code);
    throw new ApiError(`Erreur serveur (${res.status}).`, res.status, "HTTP_" + res.status);
  }
  return body as T;
}
