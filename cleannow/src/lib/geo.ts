export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;
/** Vitesse moyenne estimée en ville (km/h) pour les ETA. */
const CITY_SPEED_KMH = 25;

/** Ville de démonstration : Lyon (place Bellecour). */
export const DEMO_CITY = { name: "Lyon", lat: 45.7578, lng: 4.832 } as const;

/** Rayon maximal (km) dans lequel une demande est proposée à un prestataire. */
export const FEED_RADIUS_KM = 20;
/** Rayon maximal (km) d'affichage des prestataires côté client. */
export const NEARBY_RADIUS_KM = 15;

const toRad = (deg: number): number => (deg * Math.PI) / 180;

/** Distance orthodromique (formule de Haversine) en kilomètres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Temps de trajet estimé en minutes (minimum 2 min). */
export function estimateEtaMinutes(distanceKm: number): number {
  return Math.max(2, Math.round((distanceKm / CITY_SPEED_KMH) * 60));
}

/** Déplace un point vers une cible d'une fraction donnée (simulation GPS). */
export function stepTowards(from: LatLng, to: LatLng, fraction: number): LatLng {
  const f = Math.min(1, Math.max(0, fraction));
  return { lat: from.lat + (to.lat - from.lat) * f, lng: from.lng + (to.lng - from.lng) * f };
}

/** Point aléatoire dans un rayon donné (km) autour d'un centre. */
export function randomPointAround(center: LatLng, radiusKm: number): LatLng {
  const r = (radiusKm / EARTH_RADIUS_KM) * Math.sqrt(Math.random());
  const theta = Math.random() * 2 * Math.PI;
  const lat = center.lat + (r * Math.cos(theta) * 180) / Math.PI;
  const lng = center.lng + (r * Math.sin(theta) * 180) / Math.PI / Math.cos(toRad(center.lat));
  return { lat, lng };
}

export function roundKm(km: number): number {
  return Math.round(km * 10) / 10;
}
