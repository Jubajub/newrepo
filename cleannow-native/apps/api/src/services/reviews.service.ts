import type { CreateReviewInput, ReviewDTO } from "@cleannow/shared";
import { conflict, forbidden, notFound } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { reviewSelect, roundCents, toReviewDTO } from "../lib/serializers";
import { presence } from "../realtime/presence";

export async function createReview(authorId: string, input: CreateReviewInput): Promise<ReviewDTO> {
  const booking = await prisma.booking.findUnique({
    where: { id: input.bookingId },
    select: { clientId: true, cleanerId: true, status: true, review: { select: { id: true } } },
  });
  if (!booking) throw notFound("Réservation introuvable.");
  if (booking.clientId !== authorId) throw forbidden("Seul le client de cette réservation peut la noter.");
  if (booking.status !== "COMPLETED") throw conflict("Vous pourrez noter la prestation une fois celle-ci terminée.");
  const targetId = booking.cleanerId;
  if (!targetId) throw conflict("Aucun prestataire à noter pour cette réservation.");
  if (booking.review) throw conflict("Vous avez déjà noté cette prestation.");

  const review = await prisma.$transaction(async (tx) => {
    // `bookingId` est unique : un double envoi simultané échoue ici (409).
    const created = await tx.review.create({ data: { ...input, authorId, targetId }, select: reviewSelect });
    const ratings = await tx.review.aggregate({ where: { targetId }, _avg: { rating: true }, _count: true });
    await tx.cleanerProfile.update({
      where: { userId: targetId },
      data: { ratingAvg: roundCents(ratings._avg.rating ?? 0), ratingCount: ratings._count },
      select: { id: true },
    });
    return created;
  });
  await presence.refresh(targetId);
  return toReviewDTO(review);
}
