import type { Space } from "./session-token";

/** Erreur côté navigateur, avec un message prêt à afficher. */
export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details: Record<string, string> = {},
  ) {
    super(message);
    this.name = "ApiClientError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  space?: Space;
  signal?: AbortSignal;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readDetails(value: unknown): Record<string, string> {
  if (!isRecord(value)) return {};
  const details: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === "string") details[key] = entry;
  }
  return details;
}

/**
 * Appel JSON vers l'API interne. Le type T est garanti par le contrat
 * des routes (types partagés dans `lib/dto.ts`).
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (options.body !== undefined) headers["Content-Type"] = "application/json";
  if (options.space) headers["x-cleannow-space"] = options.space;

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? "GET",
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      credentials: "same-origin",
      cache: "no-store",
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ApiClientError("Connexion au serveur impossible. Vérifiez votre réseau.", 0);
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message =
      isRecord(payload) && typeof payload.error === "string" ? payload.error : `Erreur inattendue (${response.status}).`;
    throw new ApiClientError(message, response.status, isRecord(payload) ? readDetails(payload.details) : {});
  }
  return payload as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiClientError) return error.message;
  if (error instanceof Error) return error.message;
  return "Une erreur inattendue est survenue.";
}
