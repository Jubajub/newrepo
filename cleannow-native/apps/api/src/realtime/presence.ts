import type { LatLng, NearbyCleanerDTO } from "@cleannow/shared";
import { roundKm } from "@cleannow/shared";
import { GeoIndex, type GeoHit } from "../lib/geoIndex";
import { prisma } from "../lib/prisma";
import { roundRating } from "../lib/serializers";
import { missions } from "./missions";

/** Prestataire en ligne, avec tout ce qu'il faut pour répondre à une recherche sans toucher la base. */
export interface OnlineCleaner extends LatLng {
  userId: string;
  fullName: string;
  bio: string;
  hourlyRate: number;
  ratingAvg: number;
  ratingCount: number;
  completedJobsCount: number;
  verified: boolean;
  serviceRadiusKm: number;
}

const FLUSH_INTERVAL_MS = 5_000;

const online = new GeoIndex<OnlineCleaner>();
/** Dernières positions GPS connues ; écrites en base par lots, jamais à chaque point. */
const positions = new Map<string, LatLng>();
const dirty = new Set<string>();
let flushTimer: NodeJS.Timeout | null = null;

const profileSelect = {
  userId: true,
  bio: true,
  hourlyRate: true,
  ratingAvg: true,
  ratingCount: true,
  completedJobsCount: true,
  verified: true,
  serviceRadiusKm: true,
  isAvailable: true,
  currentLat: true,
  currentLng: true,
  user: { select: { fullName: true } },
} as const;

async function loadProfiles(where: { isAvailable: true } | { userId: string }) {
  return prisma.cleanerProfile.findMany({ where, select: profileSelect });
}

function index(profile: Awaited<ReturnType<typeof loadProfiles>>[number]): void {
  const { user, currentLat, currentLng, isAvailable, ...card } = profile;
  const position = positions.get(profile.userId) ?? (currentLat !== null && currentLng !== null ? { lat: currentLat, lng: currentLng } : null);
  if (!isAvailable || !position) {
    online.delete(profile.userId);
    return;
  }
  online.set(profile.userId, { ...card, fullName: user.fullName, lat: position.lat, lng: position.lng });
}

export const presence = {
  get onlineCount(): number {
    return online.size;
  },

  async start(): Promise<void> {
    online.clear();
    positions.clear();
    dirty.clear();
    for (const profile of await loadProfiles({ isAvailable: true })) index(profile);
    flushTimer = setInterval(() => void presence.flush(), FLUSH_INTERVAL_MS);
    flushTimer.unref();
  },

  async stop(): Promise<void> {
    if (flushTimer) clearInterval(flushTimer);
    flushTimer = null;
    await presence.flush();
  },

  /** Relit un profil modifié en base (disponibilité, rayon, note). */
  async refresh(userId: string): Promise<void> {
    const [profile] = await loadProfiles({ userId });
    if (profile) index(profile);
  },

  get: (userId: string): OnlineCleaner | undefined => online.get(userId),
  position: (userId: string): LatLng | undefined => positions.get(userId),

  move(userId: string, point: LatLng): void {
    positions.set(userId, point);
    dirty.add(userId);
    const cleaner = online.get(userId);
    if (cleaner) online.set(userId, { ...cleaner, ...point });
  },

  within: (center: LatLng, radiusKm: number): GeoHit<OnlineCleaner>[] => online.within(center, radiusKm),

  /** Prestataires en ligne et libres maintenant, du plus proche au plus lointain. */
  nearby(center: LatLng, radiusKm: number, limit: number): NearbyCleanerDTO[] {
    const result: NearbyCleanerDTO[] = [];
    for (const { item, distanceKm } of online.within(center, radiusKm)) {
      if (missions.isBusyNow(item.userId)) continue;
      const { serviceRadiusKm: _radius, ...card } = item;
      result.push({ ...card, ratingAvg: roundRating(card.ratingAvg), distanceKm: roundKm(distanceKm) });
      if (result.length === limit) break;
    }
    return result;
  },

  async flush(): Promise<void> {
    if (dirty.size === 0) return;
    const batch = [...dirty];
    dirty.clear();
    try {
      await prisma.$transaction(
        batch.flatMap((userId) => {
          const p = positions.get(userId);
          return p ? [prisma.cleanerProfile.updateMany({ where: { userId }, data: { currentLat: p.lat, currentLng: p.lng } })] : [];
        }),
      );
    } catch (err) {
      for (const userId of batch) dirty.add(userId);
      console.error("[présence] Positions non enregistrées, nouvel essai au prochain passage :", err);
    }
  },
};
