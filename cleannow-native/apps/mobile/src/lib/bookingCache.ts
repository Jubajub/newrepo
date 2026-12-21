import type { InfiniteData } from "@tanstack/react-query";
import {
  isActiveStatus,
  isAssignedStatus,
  type AvailableBookingDTO,
  type BookingDTO,
  type BookingSummaryDTO,
  type LatLng,
  type MessageDTO,
  type PageDTO,
} from "@cleannow/shared";
import { useSession } from "../store/session";
import { queryClient } from "./queryClient";

export const keys = {
  active: ["bookings", "active"] as const,
  past: ["bookings", "past"] as const,
  booking: (id: string) => ["booking", id] as const,
  messages: (id: string) => ["messages", id] as const,
  nearby: (p: LatLng) => ["nearby", p.lat.toFixed(3), p.lng.toFixed(3)] as const,
  radar: ["radar"] as const,
  stats: ["stats"] as const,
  favorites: ["favorites"] as const,
  cleaner: (id: string) => ["cleaner", id] as const,
};

export type BookingPages = InfiniteData<PageDTO<BookingSummaryDTO>, string | null>;

function toSummary(b: BookingDTO, unreadMessages: number): BookingSummaryDTO {
  const { id, address, lat, lng, scheduledAt, startsAt, durationHours, options, recurrence, cleanerPayout, createdAt } = b;
  const { clientId, cleanerId, totalPrice, status, client, cleaner, review } = b;
  return {
    id, address, lat, lng, scheduledAt, startsAt, durationHours, options, recurrence, cleanerPayout, createdAt,
    clientId, cleanerId, totalPrice, status, unreadMessages,
    clientName: client.fullName,
    cleanerName: cleaner?.fullName ?? null,
    rating: review?.rating ?? null,
  };
}

function updateActive(update: (items: BookingSummaryDTO[]) => BookingSummaryDTO[]): void {
  queryClient.setQueryData<BookingSummaryDTO[]>(keys.active, (items) => items && update(items));
}

/** Répercute une réservation reçue (réponse HTTP ou temps réel) sur tous les écrans, sans nouvelle requête. */
export function applyBooking(booking: BookingDTO): void {
  const isCleaner = useSession.getState().user?.role === "CLEANER";
  const listed = isCleaner ? isAssignedStatus(booking.status) : isActiveStatus(booking.status);
  queryClient.setQueryData(keys.booking(booking.id), booking);
  updateActive((items) => {
    const previous = items.find((b) => b.id === booking.id);
    const others = items.filter((b) => b.id !== booking.id);
    if (!listed) return others;
    return [...others, toSummary(booking, previous?.unreadMessages ?? 0)].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  });
  if (isActiveStatus(booking.status)) return;
  void queryClient.invalidateQueries({ queryKey: keys.past });
  if (isCleaner) void queryClient.invalidateQueries({ queryKey: keys.stats });
}

/** Le prestataire s'est désisté : la mission disparaît de son agenda. */
export function forgetBooking(id: string): void {
  updateActive((items) => items.filter((b) => b.id !== id));
  queryClient.removeQueries({ queryKey: keys.booking(id) });
  queryClient.removeQueries({ queryKey: keys.messages(id) });
}

export function setUnread(id: string, update: (count: number) => number): void {
  updateActive((items) => items.map((b) => (b.id === id ? { ...b, unreadMessages: update(b.unreadMessages) } : b)));
}

export function addRequest(request: AvailableBookingDTO): void {
  queryClient.setQueryData<AvailableBookingDTO[]>(keys.radar, (list = []) =>
    [...list.filter((r) => r.id !== request.id), request].sort((a, b) => a.distanceKm - b.distanceKm),
  );
}

export function removeRequest(id: string): void {
  queryClient.setQueryData<AvailableBookingDTO[]>(keys.radar, (list) => list?.filter((r) => r.id !== id));
}

/** Ajoute un message, ou remplace sa version provisoire affichée avant la réponse du serveur. */
export function addMessage(message: MessageDTO, temporaryId?: string): void {
  queryClient.setQueryData<MessageDTO[]>(
    keys.messages(message.bookingId),
    (list) => list && [...list.filter((m) => m.id !== message.id && m.id !== temporaryId), message],
  );
}
