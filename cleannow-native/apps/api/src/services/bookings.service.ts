import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  ACTIVE_BOOKING_STATUSES,
  ASSIGNED_STATUSES,
  checkTransition,
  computePrice,
  EARLY_START_MS,
  IMMEDIATE_EXPIRY_MS,
  nextOccurrence,
  type BookingDTO,
  type BookingStatus,
  type BookingSummaryDTO,
  type BookingsQuery,
  type CreateBookingInput,
  type PageDTO,
  type Recurrence,
} from "@cleannow/shared";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { prisma, type TxClient } from "../lib/prisma";
import { bookingSelect, parseOptions, summarySelect, toBookingDTO, toSummaryDTO } from "../lib/serializers";
import type { AuthUser } from "../middleware/auth";
import { hub } from "../realtime/hub";
import { missions } from "../realtime/missions";
import { presence } from "../realtime/presence";
import { conflictWhere, dispatcher, reservedForAnother, slotOf } from "./dispatch.service";

const MAX_ACTIVE_BOOKINGS = 3;

async function load(id: string): Promise<BookingDTO> {
  const row = await prisma.booking.findUnique({ where: { id }, select: bookingSelect });
  if (!row) throw notFound("Réservation introuvable.");
  return toBookingDTO(row, row.cleanerId ? presence.position(row.cleanerId) : undefined);
}

/* ---------- Création ---------- */

interface NewBooking {
  clientId: string;
  address: string;
  lat: number;
  lng: number;
  scheduledAt: Date | null;
  durationHours: number;
  optionsJson: string;
  notes: string;
  recurrence: Recurrence;
  preferredCleanerId: string | null;
}

/** Le prix est TOUJOURS calculé ici : l'application n'envoie que la durée, les options et la récurrence. */
function creationData(input: NewBooking): Prisma.BookingUncheckedCreateInput {
  const price = computePrice({
    durationHours: input.durationHours,
    options: parseOptions(input.optionsJson),
    immediate: input.scheduledAt === null,
    recurrence: input.recurrence,
  });
  const startsAt = input.scheduledAt ?? new Date();
  return {
    ...input,
    startsAt,
    endsAt: new Date(startsAt.getTime() + input.durationHours * 3_600_000),
    totalPrice: price.totalPrice,
    platformFee: price.platformFee,
    cleanerPayout: price.cleanerPayout,
    // Paiement simulé : pré-autorisation de l'empreinte bancaire (aucun prestataire de paiement réel).
    payment: { create: { amount: price.totalPrice, status: "AUTHORIZED", mockIntentId: `pi_mock_${randomUUID().replace(/-/g, "")}` } },
    events: { create: { type: "CREATED" } },
  };
}

async function assertPreferredCleaner(id: string, immediate: boolean): Promise<void> {
  const cleaner = await prisma.user.findFirst({ where: { id, role: "CLEANER" }, select: { fullName: true } });
  if (!cleaner) throw notFound("Prestataire introuvable.");
  if (immediate && (!presence.get(id) || missions.isBusyNow(id))) {
    throw conflict(`${cleaner.fullName.split(" ")[0] ?? "Ce prestataire"} n'est plus disponible immédiatement. Planifiez un créneau ou laissez la demande ouverte à tous.`);
  }
}

export async function createBooking(clientId: string, input: CreateBookingInput): Promise<BookingDTO> {
  const active = await prisma.booking.count({ where: { clientId, status: { in: [...ACTIVE_BOOKING_STATUSES] } } });
  if (active >= MAX_ACTIVE_BOOKINGS) {
    throw conflict(`Vous avez déjà ${MAX_ACTIVE_BOOKINGS} réservations en cours. Terminez-en une avant d'en créer une nouvelle.`);
  }
  if (input.preferredCleanerId) await assertPreferredCleaner(input.preferredCleanerId, input.scheduledAt === null);

  const { options, scheduledAt, ...rest } = input;
  const { id } = await prisma.booking.create({
    data: creationData({ ...rest, clientId, scheduledAt: scheduledAt ? new Date(scheduledAt) : null, optionsJson: JSON.stringify(options) }),
    select: { id: true },
  });
  const booking = await load(id);
  await dispatcher.start(id);
  return booking;
}

/* ---------- Lecture ---------- */

export async function listBookings(auth: AuthUser, query: BookingsQuery): Promise<PageDTO<BookingSummaryDTO>> {
  const active = query.scope === "active";
  const statuses: readonly BookingStatus[] = !active
    ? ["COMPLETED", "CANCELLED"]
    : auth.role === "CLEANER"
      ? ASSIGNED_STATUSES
      : ACTIVE_BOOKING_STATUSES;
  const order: Prisma.SortOrder = active ? "asc" : "desc";
  const rows = await prisma.booking.findMany({
    where: {
      status: { in: [...statuses] },
      ...(auth.role === "ADMIN" ? {} : auth.role === "CLEANER" ? { cleanerId: auth.id } : { clientId: auth.id }),
    },
    select: summarySelect,
    orderBy: [{ startsAt: order }, { id: order }],
    take: query.limit + 1,
    ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
  });
  const page = rows.slice(0, query.limit);

  const unread = new Map<string, number>();
  if (active && page.length > 0) {
    const counts = await prisma.message.groupBy({
      by: ["bookingId"],
      where: { bookingId: { in: page.map((b) => b.id) }, readAt: null, senderId: { not: auth.id } },
      _count: true,
    });
    for (const c of counts) unread.set(c.bookingId, c._count);
  }
  return {
    items: page.map((b) => toSummaryDTO(b, unread.get(b.id) ?? 0)),
    nextCursor: rows.length > query.limit ? (page.at(-1)?.id ?? null) : null,
  };
}

/** Une demande encore libre n'est visible des prestataires que sous sa forme anonymisée (radar). */
export function canViewBooking(auth: AuthUser, b: { clientId: string; cleanerId: string | null }): boolean {
  return auth.role === "ADMIN" || b.clientId === auth.id || b.cleanerId === auth.id;
}

export async function getBooking(auth: AuthUser, id: string): Promise<BookingDTO> {
  const booking = await load(id);
  if (!canViewBooking(auth, booking)) throw forbidden("Vous n'avez pas accès à cette réservation.");
  return booking;
}

/* ---------- Attribution ---------- */

/**
 * Acceptation atomique : `updateMany` conditionné à `status = PENDING` et `cleanerId = null`.
 * Si deux prestataires acceptent en même temps, un seul modifie la ligne. La première écriture porte sur le profil
 * du prestataire : ses propres acceptations simultanées passent donc l'une après l'autre, et la vérification
 * de planning ne peut pas être contournée.
 */
export async function acceptBooking(cleanerId: string, bookingId: string): Promise<BookingDTO> {
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.cleanerProfile.update({ where: { userId: cleanerId }, data: { lastAcceptAt: now }, select: { id: true } });
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
      select: { status: true, scheduledAt: true, startsAt: true, durationHours: true, dispatchedAt: true, preferredCleanerId: true, lat: true, lng: true },
    });
    if (!booking) throw notFound("Réservation introuvable.");
    if (booking.status !== "PENDING") throw conflict("Trop tard : cette mission a déjà été acceptée ou annulée.");
    if (reservedForAnother(booking, cleanerId)) throw conflict("Cette mission est proposée en priorité à un autre prestataire pour le moment.");

    const slot = slotOf(booking, now.getTime());
    const clash = await tx.booking.findFirst({ where: { cleanerId, ...conflictWhere(slot) }, select: { id: true } });
    if (clash) throw conflict("Ce créneau chevauche une mission de votre agenda (30 min de trajet comprises).");

    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: "PENDING", cleanerId: null },
      data: { cleanerId, status: "ACCEPTED", acceptedAt: now, startsAt: new Date(slot.start), endsAt: new Date(slot.end) },
    });
    if (updated.count === 0) throw conflict("Trop tard : cette mission a déjà été acceptée ou annulée.");
    await tx.bookingEvent.create({ data: { bookingId, type: "ACCEPTED" }, select: { id: true } });
  });

  dispatcher.stop(bookingId);
  const booking = await load(bookingId);
  missions.track(booking);
  hub.accepted(booking);
  hub.requestClosed(bookingId, "accepted", cleanerId);
  return booking;
}

/** Le prestataire ignore une demande : elle ne lui est plus proposée. */
export async function declineRequest(cleanerId: string, bookingId: string): Promise<void> {
  const booking = await prisma.booking.findUnique({ where: { id: bookingId }, select: { status: true, preferredCleanerId: true } });
  if (!booking) throw notFound("Réservation introuvable.");
  await prisma.bookingDecline.upsert({
    where: { bookingId_cleanerId: { bookingId, cleanerId } },
    create: { bookingId, cleanerId },
    update: {},
    select: { bookingId: true },
  });
  dispatcher.decline(bookingId, cleanerId);
  // Le prestataire préféré refuse : inutile de faire patienter le client, la demande s'ouvre à tous.
  if (booking.status === "PENDING" && booking.preferredCleanerId === cleanerId) {
    const opened = await prisma.booking.updateMany({
      where: { id: bookingId, status: "PENDING", preferredCleanerId: cleanerId },
      data: { preferredCleanerId: null, dispatchedAt: new Date() },
    });
    if (opened.count > 0) {
      hub.statusChanged(await load(bookingId));
      await dispatcher.start(bookingId);
    }
  }
}

/** Désistement : la commande du client n'est pas annulée, elle repart en recherche sans ce prestataire. */
export async function releaseBooking(auth: AuthUser, bookingId: string): Promise<void> {
  const current = await prisma.booking.findUnique({ where: { id: bookingId }, select: { status: true, cleanerId: true } });
  if (!current) throw notFound("Réservation introuvable.");
  if (current.cleanerId !== auth.id) throw forbidden("Cette mission ne vous est pas attribuée.");
  const check = checkTransition(current.status, "PENDING", auth.role);
  if (!check.ok) throw conflict("La mission a déjà commencé : le désistement n'est plus possible.");

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: current.status, cleanerId: auth.id },
      data: { status: "PENDING", cleanerId: null, preferredCleanerId: null, acceptedAt: null, dispatchedAt: now },
    });
    if (updated.count === 0) throw conflict(STALE_STATUS);
    await tx.bookingDecline.upsert({
      where: { bookingId_cleanerId: { bookingId, cleanerId: auth.id } },
      create: { bookingId, cleanerId: auth.id },
      update: {},
      select: { bookingId: true },
    });
    await tx.message.updateMany({ where: { bookingId, readAt: null }, data: { readAt: now } });
    await tx.bookingEvent.create({ data: { bookingId, type: "RELEASED" }, select: { id: true } });
  });

  missions.forget(bookingId);
  hub.leaveBooking(auth.id, bookingId);
  hub.statusChanged(await load(bookingId));
  await dispatcher.start(bookingId);
}

/* ---------- Avancement ---------- */

const STALE_STATUS = "Le statut de la réservation vient de changer. Actualisez puis réessayez.";

async function assertCanSetOff(cleanerId: string, booking: { id: string; scheduledAt: Date | null; startsAt: Date }): Promise<void> {
  if (booking.scheduledAt && booking.startsAt.getTime() - Date.now() > EARLY_START_MS) {
    throw conflict("Il est trop tôt : vous pourrez vous mettre en route 2 h avant le créneau prévu.");
  }
  const other = await prisma.booking.findFirst({
    where: { cleanerId, status: { in: ["ON_THE_WAY", "IN_PROGRESS"] }, id: { not: booking.id } },
    select: { id: true },
  });
  if (other) throw conflict("Terminez d'abord votre mission en cours.");
}

/** Réservation récurrente terminée : crée l'occurrence suivante, proposée en priorité au même prestataire. */
async function createNextOccurrence(tx: TxClient, previousId: string): Promise<string | null> {
  const b = await tx.booking.findUniqueOrThrow({
    where: { id: previousId },
    select: {
      clientId: true, cleanerId: true, address: true, lat: true, lng: true, startsAt: true,
      durationHours: true, optionsJson: true, notes: true, recurrence: true,
    },
  });
  if (b.recurrence === "NONE") return null;
  const { cleanerId, startsAt, ...rest } = b;
  const created = await tx.booking.create({
    data: creationData({ ...rest, scheduledAt: nextOccurrence(startsAt, b.recurrence), preferredCleanerId: cleanerId }),
    select: { id: true },
  });
  return created.id;
}

export async function updateStatus(auth: AuthUser, bookingId: string, target: BookingStatus): Promise<BookingDTO> {
  if (target === "ACCEPTED") throw badRequest("Utilisez POST /api/bookings/:id/accept pour accepter une mission.");
  if (target === "PENDING") throw badRequest("Utilisez POST /api/bookings/:id/release pour vous désister.");

  const current = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { id: true, clientId: true, cleanerId: true, status: true, scheduledAt: true, startsAt: true },
  });
  if (!current) throw notFound("Réservation introuvable.");
  if (!canViewBooking(auth, current)) throw forbidden("Vous n'avez pas accès à cette réservation.");
  const check = checkTransition(current.status, target, auth.role);
  if (!check.ok) throw conflict(check.reason);
  if (target === "ON_THE_WAY" && current.cleanerId) await assertCanSetOff(current.cleanerId, current);

  const now = new Date();
  const nextId = await prisma.$transaction(async (tx) => {
    // Verrou optimiste, en première écriture : la transition ne s'applique que si le statut n'a pas bougé entre-temps.
    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: current.status, cleanerId: current.cleanerId },
      data: { status: target, ...(target === "COMPLETED" ? { completedAt: now } : {}) },
    });
    if (updated.count === 0) throw conflict(STALE_STATUS);
    await tx.bookingEvent.create({ data: { bookingId, type: target }, select: { id: true } });

    if (target === "CANCELLED") {
      await tx.payment.updateMany({ where: { bookingId, status: "AUTHORIZED" }, data: { status: "REFUNDED" } });
    }
    if (target !== "COMPLETED" || !current.cleanerId) return null;
    await tx.payment.updateMany({ where: { bookingId, status: "AUTHORIZED" }, data: { status: "CAPTURED" } });
    await tx.cleanerProfile.updateMany({ where: { userId: current.cleanerId }, data: { completedJobsCount: { increment: 1 } } });
    return createNextOccurrence(tx, bookingId);
  });

  const booking = await load(bookingId);
  missions.track(booking);
  hub.statusChanged(booking);
  if (current.status === "PENDING") {
    dispatcher.stop(bookingId);
    hub.requestClosed(bookingId, "cancelled");
  }
  if (target === "COMPLETED" && current.cleanerId) await presence.refresh(current.cleanerId);
  if (nextId) await dispatcher.start(nextId);
  return booking;
}

/** Annule et rembourse les demandes restées sans réponse. */
export async function expireStaleRequests(now = new Date()): Promise<number> {
  const stale = await prisma.booking.findMany({
    where: {
      status: "PENDING",
      OR: [
        { scheduledAt: null, dispatchedAt: { lt: new Date(now.getTime() - IMMEDIATE_EXPIRY_MS) } },
        { scheduledAt: { lt: now } },
      ],
    },
    select: { id: true },
  });
  let expired = 0;
  for (const { id } of stale) {
    const done = await prisma.$transaction(async (tx) => {
      const updated = await tx.booking.updateMany({ where: { id, status: "PENDING" }, data: { status: "CANCELLED" } });
      if (updated.count === 0) return false;
      await tx.payment.updateMany({ where: { bookingId: id, status: "AUTHORIZED" }, data: { status: "REFUNDED" } });
      await tx.bookingEvent.create({ data: { bookingId: id, type: "EXPIRED" }, select: { id: true } });
      return true;
    });
    if (!done) continue;
    expired += 1;
    dispatcher.stop(id);
    hub.statusChanged(await load(id));
    hub.requestClosed(id, "expired");
  }
  return expired;
}
