import type { Prisma } from "@prisma/client";
import {
  ASSIGNED_STATUSES,
  DISPATCH_WAVES,
  dispatchRadiusKm,
  exclusiveUntil,
  haversineKm,
  MAX_DISPATCH_RADIUS_KM,
  roundKm,
  TRAVEL_BUFFER_MS,
  type AvailableBookingDTO,
  type LatLng,
  type TimeSlot,
} from "@cleannow/shared";
import { GeoIndex } from "../lib/geoIndex";
import { prisma } from "../lib/prisma";
import { requestSelect, toAvailableDTO, type RequestRow } from "../lib/serializers";
import { hub } from "../realtime/hub";
import { missions } from "../realtime/missions";
import { presence } from "../realtime/presence";

/**
 * Attribution des demandes : le prestataire préféré d'abord, puis des vagues de plus en plus larges.
 * La visibilité se déduit uniquement de l'âge de la demande ; les minuteries ne servent qu'à prévenir au bon moment.
 */
interface OpenRequest extends LatLng {
  row: RequestRow;
  declinedBy: Set<string>;
  notified: Set<string>;
  timer: NodeJS.Timeout | null;
}

/** Demandes en recherche. Peu nombreuses et éphémères, elles tiennent en mémoire : le radar ne lit pas la base. */
const open = new GeoIndex<OpenRequest>();

const RADAR_LIMIT = 50;
const searchSelect = { ...requestSelect, declines: { select: { cleanerId: true } } } as const;

type Opening = Pick<RequestRow, "preferredCleanerId" | "dispatchedAt" | "scheduledAt">;

export function slotOf(b: { scheduledAt: Date | null; startsAt: Date; durationHours: number }, now = Date.now()): TimeSlot {
  const start = b.scheduledAt ? b.startsAt.getTime() : now;
  return { start, end: start + b.durationHours * 3_600_000 };
}

/** Fin de l'exclusivité si elle court encore, et moment où la recherche s'ouvre à tous. */
function openingOf(b: Opening, now: number): { exclusiveEnd: number | null; opensAt: number } {
  const dispatchedAt = b.dispatchedAt.getTime();
  const end = exclusiveUntil({ preferredCleanerId: b.preferredCleanerId, dispatchedAt, immediate: b.scheduledAt === null });
  return { exclusiveEnd: end !== null && now < end ? end : null, opensAt: end ?? dispatchedAt };
}

/** Exclusivité en cours au profit d'un autre prestataire. */
export function reservedForAnother(b: Opening, cleanerId: string, now = Date.now()): boolean {
  return b.preferredCleanerId !== cleanerId && openingOf(b, now).exclusiveEnd !== null;
}

/** Filtre SQL des missions attribuées qui empiètent sur un créneau, marge de trajet comprise. */
export function conflictWhere(slot: TimeSlot): Prisma.BookingWhereInput {
  return {
    status: { in: [...ASSIGNED_STATUSES] },
    startsAt: { lt: new Date(slot.end + TRAVEL_BUFFER_MS) },
    endsAt: { gt: new Date(slot.start - TRAVEL_BUFFER_MS) },
  };
}

/** Règle unique, partagée par les notifications et le radar. */
function offerTo(request: OpenRequest, cleanerId: string, distanceKm: number, serviceRadiusKm: number, now: number): AvailableBookingDTO | null {
  const { row } = request;
  const { exclusiveEnd, opensAt } = openingOf(row, now);
  const reachable = exclusiveEnd !== null
    ? row.preferredCleanerId === cleanerId
    : distanceKm <= Math.min(serviceRadiusKm, dispatchRadiusKm(now - opensAt));
  if (!reachable || request.declinedBy.has(cleanerId) || !missions.isFree(cleanerId, slotOf(row, now))) return null;
  return toAvailableDTO(row, roundKm(distanceKm), exclusiveEnd);
}

function notifyReachable(request: OpenRequest, now: number): void {
  const { row, notified } = request;
  const preferred = row.preferredCleanerId ? presence.get(row.preferredCleanerId) : undefined;
  const candidates = openingOf(row, now).exclusiveEnd !== null
    ? preferred ? [{ item: preferred, distanceKm: haversineKm(preferred, row) }] : []
    : presence.within(row, MAX_DISPATCH_RADIUS_KM);
  for (const { item, distanceKm } of candidates) {
    if (notified.has(item.userId)) continue;
    const offer = offerTo(request, item.userId, distanceKm, item.serviceRadiusKm, now);
    if (!offer) continue;
    notified.add(item.userId);
    hub.newRequest(item.userId, offer);
  }
}

/** Prévient les prestataires joignables, puis programme la vague suivante. */
function run(request: OpenRequest): void {
  const now = Date.now();
  notifyReachable(request, now);
  const { opensAt } = openingOf(request.row, now);
  const next = DISPATCH_WAVES.map((w) => opensAt + w.afterMs).find((t) => t > now);
  request.timer = next === undefined ? null : setTimeout(() => run(request), next - now + 10);
  request.timer?.unref();
}

function launch({ declines, ...row }: Prisma.BookingGetPayload<{ select: typeof searchSelect }>): void {
  dispatcher.stop(row.id);
  const request: OpenRequest = {
    row, lat: row.lat, lng: row.lng, declinedBy: new Set(declines.map((d) => d.cleanerId)), notified: new Set(), timer: null,
  };
  open.set(row.id, request);
  run(request);
}

export const dispatcher = {
  get openCount(): number {
    return open.size;
  },

  /** Lance (ou relance) la recherche d'un prestataire. */
  async start(bookingId: string): Promise<void> {
    const row = await prisma.booking.findFirst({ where: { id: bookingId, status: "PENDING" }, select: searchSelect });
    if (row) launch(row);
    else dispatcher.stop(bookingId);
  },

  decline(bookingId: string, cleanerId: string): void {
    open.get(bookingId)?.declinedBy.add(cleanerId);
  },

  stop(bookingId: string): void {
    const timer = open.get(bookingId)?.timer;
    if (timer) clearTimeout(timer);
    open.delete(bookingId);
  },

  /** Au démarrage du serveur : reprend toutes les recherches en cours. */
  async resume(): Promise<void> {
    dispatcher.stopAll();
    (await prisma.booking.findMany({ where: { status: "PENDING" }, select: searchSelect })).forEach(launch);
  },

  stopAll(): void {
    for (const { row } of open.values()) dispatcher.stop(row.id);
  },
};

/** Demandes accessibles à un prestataire en ce moment, de la plus proche à la plus lointaine. */
export function listRequestsFor(cleanerId: string, position: LatLng, serviceRadiusKm: number): AvailableBookingDTO[] {
  const now = Date.now();
  const visible: AvailableBookingDTO[] = [];
  // Un client qui a choisi ce prestataire est toujours visible, même au-delà du rayon maximal.
  const reserved = open.values()
    .filter((r) => r.row.preferredCleanerId === cleanerId)
    .map((item) => ({ item, distanceKm: haversineKm(position, item) }));
  const around = open.within(position, MAX_DISPATCH_RADIUS_KM).filter((hit) => hit.item.row.preferredCleanerId !== cleanerId);
  for (const { item, distanceKm } of [...reserved, ...around]) {
    const offer = offerTo(item, cleanerId, distanceKm, serviceRadiusKm, now);
    if (offer) visible.push(offer);
    if (visible.length === RADAR_LIMIT) break;
  }
  return visible;
}
