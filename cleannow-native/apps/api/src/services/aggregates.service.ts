import type { TxClient } from "../lib/prisma";

/** Recalcule (de façon idempotente) la note moyenne et le nombre de missions terminées d'un prestataire. */
export async function refreshCleanerAggregates(tx: TxClient, cleanerId: string): Promise<void> {
  const [ratings, completed] = await Promise.all([
    tx.review.aggregate({ where: { targetId: cleanerId }, _avg: { rating: true } }),
    tx.booking.count({ where: { cleanerId, status: "COMPLETED" } }),
  ]);
  await tx.cleanerProfile.update({
    where: { userId: cleanerId },
    data: {
      ratingAvg: Math.round((ratings._avg.rating ?? 0) * 100) / 100,
      completedJobsCount: completed,
    },
  });
}
