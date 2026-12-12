import "server-only";
import { Prisma, type BookingStatus } from "@prisma/client";
import { prisma } from "./prisma";
import { ApiError } from "./http";
import { assertTransition, CLEANER_ACTIVE_STATUSES } from "./booking-state";
import { computePrice } from "./pricing";
import { createMockPaymentIntentId } from "./payments";
import { bookingInclude, serializeBooking } from "./serializers";
import type { BookingDTO } from "./dto";
import type { SessionUser } from "./auth";
import type { CreateBookingInput } from "./validation";

async function loadBooking(id: string): Promise<BookingDTO> {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new ApiError(404, "Réservation introuvable.");
  return serializeBooking(booking);
}

/** Crée une réservation et autorise le paiement simulé (transaction). */
export async function createBooking(user: SessionUser, input: CreateBookingInput): Promise<BookingDTO> {
  const active = await prisma.booking.count({
    where: { clientId: user.id, status: { in: ["PENDING", "ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"] }, scheduledAt: null },
  });
  if (input.mode === "NOW" && active > 0) {
    throw new ApiError(409, "Vous avez déjà une demande immédiate en cours.");
  }

  // Le prix est toujours recalculé côté serveur : le client ne fixe jamais le montant.
  const price = computePrice(input.durationHours, input.options);

  const booking = await prisma.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        clientId: user.id,
        address: input.address,
        lat: input.lat,
        lng: input.lng,
        scheduledAt: input.mode === "SCHEDULED" && input.scheduledAt ? new Date(input.scheduledAt) : null,
        durationHours: input.durationHours,
        options: input.options,
        totalPrice: price.totalPrice,
        platformFee: price.platformFee,
        cleanerPayout: price.cleanerPayout,
        status: "PENDING",
      },
    });
    await tx.payment.create({
      data: {
        bookingId: created.id,
        amount: price.totalPrice,
        status: "AUTHORIZED",
        mockIntentId: createMockPaymentIntentId(),
      },
    });
    return created;
  });

  return loadBooking(booking.id);
}

/** Lecture d'une réservation, réservée au client et au prestataire concernés. */
export async function getBookingForUser(user: SessionUser, id: string): Promise<BookingDTO> {
  const booking = await prisma.booking.findUnique({ where: { id }, include: bookingInclude });
  if (!booking) throw new ApiError(404, "Réservation introuvable.");
  const isClient = booking.clientId === user.id;
  const isCleaner = booking.cleanerId === user.id;
  const cleanerCanPreview = user.role === "CLEANER" && booking.status === "PENDING";
  if (!isClient && !isCleaner && !cleanerCanPreview && user.role !== "ADMIN") {
    throw new ApiError(403, "Vous n'avez pas accès à cette réservation.");
  }
  return serializeBooking(booking);
}

export async function listBookingsForUser(user: SessionUser): Promise<BookingDTO[]> {
  const where: Prisma.BookingWhereInput =
    user.role === "CLEANER" ? { cleanerId: user.id } : user.role === "CLIENT" ? { clientId: user.id } : {};
  const bookings = await prisma.booking.findMany({
    where,
    include: bookingInclude,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return bookings.map(serializeBooking);
}

/**
 * Acceptation atomique : la mise à jour conditionnelle (status = PENDING ET
 * cleanerId NULL) garantit qu'un seul prestataire peut gagner la course,
 * même si deux requêtes arrivent simultanément.
 */
export async function acceptBooking(user: SessionUser, id: string): Promise<BookingDTO> {
  await prisma.$transaction(async (tx) => {
    const profile = await tx.cleanerProfile.findUnique({ where: { userId: user.id } });
    if (!profile) throw new ApiError(403, "Profil prestataire introuvable.");
    if (!profile.isAvailable) throw new ApiError(409, "Passez en ligne pour accepter une mission.");

    const busy = await tx.booking.count({
      where: { cleanerId: user.id, status: { in: [...CLEANER_ACTIVE_STATUSES] } },
    });
    if (busy > 0) throw new ApiError(409, "Terminez votre mission en cours avant d'en accepter une autre.");

    const current = await tx.booking.findUnique({ where: { id }, select: { status: true } });
    if (!current) throw new ApiError(404, "Réservation introuvable.");
    if (current.status !== "PENDING") {
      throw new ApiError(409, "Cette mission n'est plus disponible.");
    }
    assertTransition(current.status, "ACCEPTED", "CLEANER");

    const result = await tx.booking.updateMany({
      where: { id, status: "PENDING", cleanerId: null },
      data: { status: "ACCEPTED", cleanerId: user.id },
    });
    if (result.count !== 1) {
      throw new ApiError(409, "Cette mission vient d'être acceptée par un autre prestataire.");
    }
  });
  return loadBooking(id);
}

type CleanerTarget = Extract<BookingStatus, "ON_THE_WAY" | "IN_PROGRESS" | "COMPLETED">;

/** Fait avancer la mission active du prestataire d'une étape. */
export async function advanceBooking(user: SessionUser, id: string, to: CleanerTarget): Promise<BookingDTO> {
  await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id },
      select: { status: true, cleanerId: true, cleanerPayout: true, lat: true, lng: true },
    });
    if (!booking) throw new ApiError(404, "Réservation introuvable.");
    if (booking.cleanerId !== user.id) throw new ApiError(403, "Cette mission ne vous est pas assignée.");
    assertTransition(booking.status, to, "CLEANER");

    // Verrou optimiste : la transition échoue si le statut a changé entre-temps.
    const updated = await tx.booking.updateMany({
      where: { id, status: booking.status, cleanerId: user.id },
      data: { status: to },
    });
    if (updated.count !== 1) throw new ApiError(409, "Le statut de la mission a changé, rechargez la page.");

    if (to === "IN_PROGRESS") {
      // Le prestataire est arrivé : sa position est celle de l'adresse.
      await tx.cleanerProfile.update({
        where: { userId: user.id },
        data: { currentLat: booking.lat, currentLng: booking.lng },
      });
    }

    if (to === "COMPLETED") {
      const captured = await tx.payment.updateMany({
        where: { bookingId: id, status: "AUTHORIZED" },
        data: { status: "CAPTURED" },
      });
      if (captured.count !== 1) throw new ApiError(409, "Le paiement n'a pas pu être capturé.");
      await tx.cleanerProfile.update({
        where: { userId: user.id },
        data: { completedJobsCount: { increment: 1 } },
      });
    }
  });
  return loadBooking(id);
}

/** Annulation par le client (avant que le prestataire ne soit en route). */
export async function cancelBooking(user: SessionUser, id: string): Promise<BookingDTO> {
  await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id }, select: { status: true, clientId: true } });
    if (!booking) throw new ApiError(404, "Réservation introuvable.");
    if (booking.clientId !== user.id && user.role !== "ADMIN") {
      throw new ApiError(403, "Vous ne pouvez pas annuler cette réservation.");
    }
    assertTransition(booking.status, "CANCELLED", user.role);
    const updated = await tx.booking.updateMany({
      where: { id, status: booking.status },
      data: { status: "CANCELLED" },
    });
    if (updated.count !== 1) throw new ApiError(409, "Le statut de la réservation a changé, réessayez.");
    await tx.payment.updateMany({
      where: { bookingId: id, status: "AUTHORIZED" },
      data: { status: "REFUNDED" },
    });
  });
  return loadBooking(id);
}

/** Dépose un avis et recalcule la note moyenne du prestataire. */
export async function createReview(
  user: SessionUser,
  input: { bookingId: string; rating: number; comment: string },
): Promise<BookingDTO> {
  try {
    await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findUnique({
        where: { id: input.bookingId },
        select: { status: true, clientId: true, cleanerId: true },
      });
      if (!booking) throw new ApiError(404, "Réservation introuvable.");
      if (booking.clientId !== user.id) throw new ApiError(403, "Seul le client peut noter cette mission.");
      if (booking.status !== "COMPLETED" || !booking.cleanerId) {
        throw new ApiError(409, "Vous pourrez noter la mission une fois terminée.");
      }
      await tx.review.create({
        data: {
          bookingId: input.bookingId,
          authorId: user.id,
          targetId: booking.cleanerId,
          rating: input.rating,
          comment: input.comment,
        },
      });
      const agg = await tx.review.aggregate({ where: { targetId: booking.cleanerId }, _avg: { rating: true } });
      await tx.cleanerProfile.update({
        where: { userId: booking.cleanerId },
        data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 100) / 100 },
      });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(409, "Vous avez déjà noté cette mission.");
    }
    throw error;
  }
  return loadBooking(input.bookingId);
}
