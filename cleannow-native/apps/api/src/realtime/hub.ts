import type { Server, Socket } from "socket.io";
import {
  SOCKET_ROOMS,
  type AvailableBookingDTO,
  type BookingDTO,
  type BookingTakenPayload,
  type ClientToServerEvents,
  type MessageDTO,
  type MessagesReadPayload,
  type Role,
  type ServerToClientEvents,
} from "@cleannow/shared";

export interface SocketData {
  userId: string;
  role: Role;
}

type InterServerEvents = Record<string, never>;
export type CleanNowServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
export type CleanNowSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

let io: CleanNowServer | null = null;

export function attachHub(server: CleanNowServer): void {
  io = server;
}

/** Diffusions vers les applications. Chaque événement ne part qu'aux personnes concernées. */
export const hub = {
  newRequest(cleanerId: string, request: AvailableBookingDTO): void {
    io?.to(SOCKET_ROOMS.user(cleanerId)).emit("booking:new_request", request);
  },

  /** Retire une demande des radars (message de quelques octets, sans donnée client). */
  requestClosed(bookingId: string, reason: BookingTakenPayload["reason"], exceptCleanerId?: string): void {
    if (!io) return;
    const radar = io.to(SOCKET_ROOMS.availableCleaners);
    (exceptCleanerId ? radar.except(SOCKET_ROOMS.user(exceptCleanerId)) : radar).emit("booking:taken", { bookingId, reason });
  },

  accepted(booking: BookingDTO): void {
    io?.to(audience(booking)).emit("booking:accepted", booking);
  },

  statusChanged(booking: BookingDTO): void {
    io?.to(audience(booking)).emit("booking:status_changed", booking);
  },

  message(message: MessageDTO, participants: string[]): void {
    io?.to(participants.map(SOCKET_ROOMS.user)).emit("message:new", message);
  },

  messagesRead(payload: MessagesReadPayload, participants: string[]): void {
    io?.to(participants.map(SOCKET_ROOMS.user)).emit("message:read", payload);
  },

  /** Un prestataire qui s'est désisté ne reçoit plus rien sur cette réservation. */
  leaveBooking(userId: string, bookingId: string): void {
    io?.in(SOCKET_ROOMS.user(userId)).socketsLeave(SOCKET_ROOMS.booking(bookingId));
  },

  syncAvailability(userId: string, isAvailable: boolean): void {
    const sockets = io?.in(SOCKET_ROOMS.user(userId));
    if (isAvailable) sockets?.socketsJoin(SOCKET_ROOMS.availableCleaners);
    else sockets?.socketsLeave(SOCKET_ROOMS.availableCleaners);
  },
};

function audience(booking: BookingDTO): string[] {
  const rooms = [SOCKET_ROOMS.user(booking.clientId), SOCKET_ROOMS.booking(booking.id)];
  if (booking.cleanerId) rooms.push(SOCKET_ROOMS.user(booking.cleanerId));
  return rooms;
}
