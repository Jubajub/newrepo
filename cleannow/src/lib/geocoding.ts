import "server-only";
import { z } from "zod";
import { ApiError } from "./http";
import type { GeocodeResultDTO } from "./dto";
import type { LatLng } from "./geo";

/** Géocodage via Nominatim (OpenStreetMap) — aucune clé API requise. */
const NOMINATIM_URL = "https://nominatim.openstreetmap.org";
const USER_AGENT = "CleanNow-MVP/1.0 (demo locale)";
const TIMEOUT_MS = 6000;

const searchResultSchema = z.array(
  z.object({ display_name: z.string(), lat: z.coerce.number(), lon: z.coerce.number() }),
);
const reverseResultSchema = z.object({ display_name: z.string().optional() });

async function nominatim(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(path, NOMINATIM_URL);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  let response: Response;
  try {
    response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept-Language": "fr" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(502, "Service de géocodage injoignable. Sélectionnez la position sur la carte.");
  }
  if (!response.ok) {
    throw new ApiError(502, "Le service de géocodage a renvoyé une erreur.");
  }
  return response.json();
}

export async function searchAddress(query: string): Promise<GeocodeResultDTO[]> {
  const raw = await nominatim("/search", { q: query, format: "json", limit: "5", countrycodes: "fr" });
  const parsed = searchResultSchema.safeParse(raw);
  if (!parsed.success) throw new ApiError(502, "Réponse de géocodage inattendue.");
  return parsed.data.map((r) => ({ label: r.display_name, lat: r.lat, lng: r.lon }));
}

/** Adresse lisible d'un point ; repli sur les coordonnées si le service échoue. */
export async function reverseGeocode(point: LatLng): Promise<GeocodeResultDTO> {
  const fallback: GeocodeResultDTO = {
    label: `Position sélectionnée (${point.lat.toFixed(5)}, ${point.lng.toFixed(5)})`,
    lat: point.lat,
    lng: point.lng,
  };
  try {
    const raw = await nominatim("/reverse", {
      lat: point.lat.toString(),
      lon: point.lng.toString(),
      format: "json",
      zoom: "18",
    });
    const parsed = reverseResultSchema.safeParse(raw);
    if (!parsed.success || !parsed.data.display_name) return fallback;
    return { label: parsed.data.display_name, lat: point.lat, lng: point.lng };
  } catch {
    return fallback;
  }
}
