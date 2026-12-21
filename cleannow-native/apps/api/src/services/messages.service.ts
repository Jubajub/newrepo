import { isAssignedStatus, type MessageDTO, type SendMessageInput } from "@cleannow/shared";
import { conflict, forbidden, notFound } from "../lib/errors";
import { prisma } from "../lib/prisma";
import { toMessageDTO } from "../lib/serializers";
import { hub } from "../realtime/hub";

/** La conversation reste ouverte quelque temps après la mission (objet oublié, facture…). */
const CLOSING_DELAY_MS = 24 * 3_600_000;
const HISTORY_LIMIT = 200;

/** Conversation entre le client et le prestataire ACTUEL : elle repart de zéro après un désistement. */
async function conversationOf(userId: string, bookingId: string) {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: { clientId: true, cleanerId: true, status: true, acceptedAt: true, completedAt: true },
  });
  if (!booking) throw notFound("Réservation introuvable.");
  if (booking.clientId !== userId && booking.cleanerId !== userId) throw forbidden("Vous n'avez pas accès à cette conversation.");
  if (!booking.cleanerId || !booking.acceptedAt) throw conflict("La messagerie s'ouvre dès qu'un prestataire a accepté la mission.");
  return { ...booking, since: booking.acceptedAt, participants: [booking.clientId, booking.cleanerId] };
}

export async function listMessages(userId: string, bookingId: string): Promise<MessageDTO[]> {
  const { since } = await conversationOf(userId, bookingId);
  const rows = await prisma.message.findMany({
    where: { bookingId, createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
    take: HISTORY_LIMIT,
  });
  return rows.reverse().map(toMessageDTO);
}

export async function sendMessage(userId: string, bookingId: string, input: SendMessageInput): Promise<MessageDTO> {
  const { status, completedAt, participants } = await conversationOf(userId, bookingId);
  const open = isAssignedStatus(status) || (completedAt !== null && Date.now() - completedAt.getTime() < CLOSING_DELAY_MS);
  if (!open) throw conflict("Cette conversation est terminée.");
  const message = toMessageDTO(await prisma.message.create({ data: { bookingId, senderId: userId, body: input.body } }));
  hub.message(message, participants);
  return message;
}

export async function markRead(userId: string, bookingId: string): Promise<void> {
  const { participants } = await conversationOf(userId, bookingId);
  const readAt = new Date();
  const updated = await prisma.message.updateMany({ where: { bookingId, readAt: null, senderId: { not: userId } }, data: { readAt } });
  if (updated.count > 0) hub.messagesRead({ bookingId, readerId: userId, readAt: readAt.toISOString() }, participants);
}
