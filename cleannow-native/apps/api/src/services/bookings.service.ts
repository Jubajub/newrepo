import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import {
  ACTIVE_BOOKING_STATUSES,
  checkTransition,
  computePrice,
  type BookingDTO,
  type BookingStatus,
  type CreateBookingInput,
} from "@cleannow/shared";
import { prisma } from "../lib/prisma";
import { badRequest, conflict, forbidden, notFound } from "../lib/errors";
import { bookingInclude, toBookingDTO } from "../lib/serializers";
import type { AuthUser } from "../middleware/auth";
import { refreshCleanerAggregates } from "./aggregates.service";

export async function createBooking(clientId: string, input: CreateBookingInput): Promise<BookingDTO> {
  const active = await prisma.booking.count({
    where: { clientId, status: { in: [...ACTIVE_BOOKING_STATUSES] } },
  });
  if (active >= 3) throw conflict("Vous avez déjà 3 réservations en cours. Terminez-en une avant d'en créer une nouvelle.");

  // Le prix est TOUJOURS recalculé côté serveur : le mobile n'envoie que la durée et les options.
  const price = computePrice({
    durationHours: input.durationHours,
    options: input.options,
    immediate: input.scheduledAt === null,
  });

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        clientId,
        address: input.address,
        lat: input.lat,
        lng: input.lng,
        scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
        durationHours: input.durationHours,
        optionsJson: JSON.stringify(input.options),
        totalPrice: price.totalPrice,
        platformFee: price.platformFee,
        cleanerPayout: price.cleanerPayout,
        status: "PENDING",
      },
    });
    // Paiement simulé : pré-autorisation de l'empreinte bancaire (aucun PSP réel).
    await tx.payment.create({
      data: {
        bookingId: created.id,
        amount: price.totalPrice,
        status: "AUTHORIZED",
        mockIntentId: `pi_mock_${randomUUID().replace(/-/g, "")}`,
      },
    });
    return tx.booking.findUniqueOrThrow({ where: { id: created.id }, include: bookingInclude });
  });
  return toBookingDTO(booking);
}

export async function listBookings(auth: AuthUser): Promise<BookingDTO[]> {
  const where: Prisma.BookingWhereInput =
    auth.role === "ADMIN" ? {} : auth.role === "CLEANER" ? { cleanerId: auth.id } : { clientId: auth.id };
  const bookings = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return bookings.map(toBookingDTO);
}

export function canViewBooking(auth: AuthUser, b: { clientId: string; cleanerId: string | null; status: BookingStatus }): boolean {
  if (auth.role === "ADMIN") return true;
  if (b.clientId === auth.id || b.cleanerId === auth.id) return true;
  // Un prestataire peut consulter une mission encore libre avant de l'accepter.
  return auth.role === "CLEANER" && b.status === "PENDING" && b.cleanerId === null;
}

export async function getBooking(auth: AuthUser, id: string): Promise<BookingDTO> {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw notFound("Réservation introuvable.");
  if (!canViewBooking(auth, booking)) throw forbidden("Vous n'avez pas accès à cette réservation.");
  return toBookingDTO(booking);
}

/**
 * Acceptation atomique : `updateMany` conditionné à `status = PENDING` et `cleanerId = null`.
 * Si deux prestataires acceptent simultanément, un seul `updateMany` modifie une ligne ; l'autre obtient count = 0.
 */
export async function acceptBooking(cleanerId: string, bookingId: string): Promise<BookingDTO> {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.booking.findUnique({ where: { id: bookingId }, select: { id: true } });
    if (!existing) throw notFound("Réservation introuvable.");

    const busy = await tx.booking.count({
      where: { cleanerId, status: { in: ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"] } },
    });
    if (busy > 0) throw conflict("Vous avez déjà une mission en cours. Terminez-la avant d'en accepter une autre.");

    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: "PENDING", cleanerId: null },
      data: { cleanerId, status: "ACCEPTED" },
    });
    if (updated.count === 0) throw conflict("Trop tard : cette mission a déjà été acceptée ou annulée.");

    return tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: bookingInclude });
  });
  return toBookingDTO(result);
}

export interface StatusUpdateResult {
  booking: BookingDTO;
  previousStatus: BookingStatus;
}

export async function updateStatus(auth: AuthUser, bookingId: string, target: BookingStatus): Promise<StatusUpdateResult> {
  if (target === "ACCEPTED") throw badRequest("Utilisez POST /api/bookings/:id/accept pour accepter une mission.");

  const result = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: bookingId }, include: { payment: true } });
    if (!booking) throw notFound("Réservation introuvable.");

    const isClient = booking.clientId === auth.id;
    const isCleaner = booking.cleanerId === auth.id;
    if (auth.role !== "ADMIN" && !isClient && !isCleaner) {
      throw forbidden("Vous n'avez pas accès à cette réservation.");
    }

    const check = checkTransition(booking.status, target, auth.role);
    if (!check.ok) throw conflict(check.reason);

    // Verrou optimiste : la transition ne s'applique que si le statut n'a pas changé entre-temps.
    const updated = await tx.booking.updateMany({
      where: { id: bookingId, status: booking.status },
      data: { status: target },
    });
    if (updated.count === 0) throw conflict("Le statut de la réservation vient de changer. Actualisez puis réessayez.");

    if (target === "COMPLETED" && booking.payment) {
      await tx.payment.update({ where: { bookingId }, data: { status: "CAPTURED" } });
    }
    if (target === "CANCELLED" && booking.payment?.status === "AUTHORIZED") {
      await tx.payment.update({ where: { bookingId }, data: { status: "REFUNDED" } });
    }
    if (target === "COMPLETED" && booking.cleanerId) {
      await refreshCleanerAggregates(tx, booking.cleanerId);
    }
    const fresh = await tx.booking.findUniqueOrThrow({ where: { id: bookingId }, include: bookingInclude });
    return { fresh, previousStatus: booking.status };
  });
  return { booking: toBookingDTO(result.fresh), previousStatus: result.previousStatus };
}

/** Vérifie qu'un prestataire peut diffuser sa position pour une réservation donnée. */
export async function assertCanBroadcastLocation(cleanerId: string, bookingId: string): Promise<void> {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { cleanerId: true, status: true },
  });
  if (!booking) throw notFound("Réservation introuvable.");
  if (booking.cleanerId !== cleanerId) throw forbidden("Cette mission ne vous est pas attribuée.");
  if (!["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"].includes(booking.status)) {
    throw conflict("La mission n'est pas en cours : position non diffusée.");
  }
}
