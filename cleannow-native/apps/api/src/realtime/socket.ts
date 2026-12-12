import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import {
  locationUpdateSchema,
  SOCKET_ROOMS,
  type AvailableBookingDTO,
  type BookingDTO,
  type ClientToServerEvents,
  type Role,
  type ServerToClientEvents,
} from "@cleannow/shared";
import { HttpError } from "../lib/errors";
import { verifyAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import { assertCanBroadcastLocation, canViewBooking } from "../services/bookings.service";
import { updateLocation } from "../services/cleaners.service";

interface SocketData {
  userId: string;
  role: Role;
}

type InterServerEvents = Record<string, never>;
export type CleanNowServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type CleanNowSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

let io: CleanNowServer | null = null;

function errorMessage(err: unknown): string {
  return err instanceof HttpError ? err.message : "Erreur temps réel inattendue.";
}

export function initSocket(httpServer: HttpServer, corsOrigin: string): CleanNowServer {
  const server: CleanNowServer = new Server(httpServer, {
    cors: { origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((o) => o.trim()) },
    pingInterval: 10_000,
    pingTimeout: 8_000,
  });

  // Authentification JWT au handshake : `io(url, { auth: { token } })`.
  server.use((socket, next) => {
    const raw: unknown = socket.handshake.auth.token;
    if (typeof raw !== "string" || raw.length === 0) {
      next(new Error("Authentification requise."));
      return;
    }
    try {
      const claims = verifyAccessToken(raw);
      socket.data.userId = claims.sub;
      socket.data.role = claims.role;
      next();
    } catch (err) {
      next(new Error(errorMessage(err)));
    }
  });

  server.on("connection", (socket) => {
    void onConnection(socket);
  });

  io = server;
  return server;
}

async function onConnection(socket: CleanNowSocket): Promise<void> {
  const { userId, role } = socket.data;
  await socket.join(SOCKET_ROOMS.user(userId));

  if (role === "CLEANER") {
    const profile = await prisma.cleanerProfile.findUnique({ where: { userId }, select: { isAvailable: true } });
    if (profile?.isAvailable) await socket.join(SOCKET_ROOMS.availableCleaners);
  }

  socket.on("booking:join", async ({ bookingId }, ack) => {
    try {
      const booking = await prisma.booking.findUnique({
        where: { id: String(bookingId) },
        select: { clientId: true, cleanerId: true, status: true },
      });
      if (!booking || !canViewBooking({ id: userId, role }, booking)) {
        ack?.({ ok: false, message: "Accès refusé à cette réservation." });
        return;
      }
      await socket.join(SOCKET_ROOMS.booking(String(bookingId)));
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: errorMessage(err) });
    }
  });

  socket.on("booking:leave", ({ bookingId }) => {
    void socket.leave(SOCKET_ROOMS.booking(String(bookingId)));
  });

  socket.on("cleaner:update_location", async (payload, ack) => {
    const parsed = locationUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      ack?.({ ok: false, message: "Coordonnées invalides." });
      return;
    }
    if (role !== "CLEANER") {
      ack?.({ ok: false, message: "Réservé aux prestataires." });
      return;
    }
    try {
      const { bookingId, lat, lng } = parsed.data;
      await assertCanBroadcastLocation(userId, bookingId);
      await updateLocation(userId, lat, lng);
      socket.to(SOCKET_ROOMS.booking(bookingId)).emit("cleaner:location_updated", {
        bookingId,
        cleanerId: userId,
        lat,
        lng,
        at: new Date().toISOString(),
      });
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: errorMessage(err) });
    }
  });
}

/* ---------- Émetteurs utilisés par les contrôleurs ---------- */

function getIo(): CleanNowServer | null {
  return io;
}

export function emitNewBookingRequest(booking: BookingDTO): void {
  const payload: AvailableBookingDTO = { ...booking, distanceKm: null };
  getIo()?.to(SOCKET_ROOMS.availableCleaners).emit("booking:new_request", payload);
}

export function emitBookingAccepted(booking: BookingDTO): void {
  const server = getIo();
  if (!server || !booking.cleanerId) return;
  server
    .to([SOCKET_ROOMS.user(booking.clientId), SOCKET_ROOMS.booking(booking.id), SOCKET_ROOMS.user(booking.cleanerId)])
    .emit("booking:accepted", booking);
  // Retire la mission du radar des autres prestataires.
  server
    .to(SOCKET_ROOMS.availableCleaners)
    .except(SOCKET_ROOMS.user(booking.cleanerId))
    .emit("booking:taken", { bookingId: booking.id, cleanerId: booking.cleanerId });
}

export function emitBookingStatusChanged(booking: BookingDTO, previousStatus: BookingDTO["status"]): void {
  const server = getIo();
  if (!server) return;
  const rooms = [SOCKET_ROOMS.user(booking.clientId), SOCKET_ROOMS.booking(booking.id)];
  if (booking.cleanerId) rooms.push(SOCKET_ROOMS.user(booking.cleanerId));
  // Une demande annulée alors qu'elle était encore libre doit disparaître des radars.
  if (previousStatus === "PENDING") rooms.push(SOCKET_ROOMS.availableCleaners);
  server.to(rooms).emit("booking:status_changed", booking);
}

/** Fait rejoindre/quitter la room `available_cleaners` à toutes les connexions d'un prestataire. */
export function syncCleanerAvailability(userId: string, isAvailable: boolean): void {
  const server = getIo();
  if (!server) return;
  const target = server.in(SOCKET_ROOMS.user(userId));
  if (isAvailable) target.socketsJoin(SOCKET_ROOMS.availableCleaners);
  else target.socketsLeave(SOCKET_ROOMS.availableCleaners);
}
