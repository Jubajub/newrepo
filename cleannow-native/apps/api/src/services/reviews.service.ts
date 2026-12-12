import type { CreateReviewInput, ReviewDTO } from "@cleannow/shared";
import { prisma } from "../lib/prisma";
import { conflict, forbidden, notFound } from "../lib/errors";
import { toReviewDTO } from "../lib/serializers";
import { refreshCleanerAggregates } from "./aggregates.service";

export async function createReview(authorId: string, input: CreateReviewInput): Promise<ReviewDTO> {
  const review = await prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({ where: { id: input.bookingId }, include: { review: true } });
    if (!booking) throw notFound("Réservation introuvable.");
    if (booking.clientId !== authorId) throw forbidden("Seul le client de cette réservation peut la noter.");
    if (booking.status !== "COMPLETED") throw conflict("Vous pourrez noter la prestation une fois celle-ci terminée.");
    if (!booking.cleanerId) throw conflict("Aucun prestataire à noter pour cette réservation.");
    if (booking.review) throw conflict("Vous avez déjà noté cette prestation.");

    const created = await tx.review.create({
      data: {
        bookingId: booking.id,
        authorId,
        targetId: booking.cleanerId,
        rating: input.rating,
        comment: input.comment,
      },
      include: { author: true },
    });
    await refreshCleanerAggregates(tx, booking.cleanerId);
    return created;
  });
  return toReviewDTO(review);
}
