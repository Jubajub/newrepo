export interface LatLng {
  lat: number;
  lng: number;
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** Distance orthodromique (formule de Haversine) en kilomètres. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Arrondit une distance à 0,1 km près. */
export function roundKm(km: number): number {
  return Math.round(km * 10) / 10;
}

/** Points intermédiaires réguliers entre deux positions (départ exclu, arrivée incluse). */
export function interpolatePath(from: LatLng, to: LatLng, steps: number): LatLng[] {
  const safeSteps = Math.max(1, Math.floor(steps));
  const points: LatLng[] = [];
  for (let i = 1; i <= safeSteps; i += 1) {
    const t = i / safeSteps;
    points.push({
      lat: from.lat + (to.lat - from.lat) * t,
      lng: from.lng + (to.lng - from.lng) * t,
    });
  }
  return points;
}

/** Estimation grossière du temps de trajet urbain (25 km/h de moyenne), en minutes. */
export function estimateEtaMinutes(km: number, averageKmh = 25): number {
  return Math.max(1, Math.round((km / averageKmh) * 60));
}

export function isValidLatLng(p: LatLng): boolean {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= -90 &&
    p.lat <= 90 &&
    p.lng >= -180 &&
    p.lng <= 180
  );
}

/** Adresse sans numéro de rue : ce qu'un prestataire voit avant d'avoir accepté la mission. */
export function maskAddress(address: string): string {
  return address.replace(/^\s*\d+\s*(bis|ter|quater|[a-d](?=\s))?\s*,?\s*/i, "") || address;
}

/** Position floutée à ~100 m près. */
export function blurLatLng(p: LatLng): LatLng {
  return { lat: Math.round(p.lat * 1_000) / 1_000, lng: Math.round(p.lng * 1_000) / 1_000 };
}
