import type { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { locationUpdateSchema, SOCKET_ROOMS } from "@cleannow/shared";
import { HttpError } from "../lib/errors";
import { verifyAccessToken } from "../lib/jwt";
import { prisma } from "../lib/prisma";
import { canViewBooking } from "../services/bookings.service";
import { attachHub, type CleanNowServer, type CleanNowSocket } from "./hub";
import { missions } from "./missions";
import { presence } from "./presence";

/** Coupure réseau plus courte que ce délai : les événements manqués sont rejoués à la reconnexion. */
const RECOVERY_WINDOW_MS = 2 * 60_000;

function errorMessage(err: unknown): string {
  return err instanceof HttpError ? err.message : "Erreur temps réel inattendue.";
}

export function initSocket(httpServer: HttpServer, corsOrigin: string): CleanNowServer {
  const server: CleanNowServer = new Server(httpServer, {
    cors: { origin: corsOrigin === "*" ? true : corsOrigin.split(",").map((o) => o.trim()) },
    pingInterval: 10_000,
    pingTimeout: 8_000,
    connectionStateRecovery: { maxDisconnectionDuration: RECOVERY_WINDOW_MS, skipMiddlewares: false },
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

  server.on("connection", onConnection);
  attachHub(server);
  return server;
}

function onConnection(socket: CleanNowSocket): void {
  const { userId, role } = socket.data;
  void socket.join(SOCKET_ROOMS.user(userId));
  if (role === "CLEANER" && presence.get(userId)) void socket.join(SOCKET_ROOMS.availableCleaners);

  socket.on("booking:join", async (payload, ack) => {
    try {
      const bookingId = String(payload?.bookingId);
      const booking = await prisma.booking.findUnique({
        where: { id: bookingId },
        select: { clientId: true, cleanerId: true },
      });
      if (!booking || !canViewBooking({ id: userId, role }, booking)) {
        ack?.({ ok: false, message: "Accès refusé à cette réservation." });
        return;
      }
      await socket.join(SOCKET_ROOMS.booking(bookingId));
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, message: errorMessage(err) });
    }
  });

  socket.on("booking:leave", (payload) => {
    void socket.leave(SOCKET_ROOMS.booking(String(payload?.bookingId)));
  });

  socket.on("message:typing", (payload) => {
    const bookingId = String(payload?.bookingId);
    const room = SOCKET_ROOMS.booking(bookingId);
    // Seuls les participants ont pu rejoindre la room.
    if (socket.rooms.has(room)) socket.to(room).volatile.emit("message:typing", { bookingId, userId });
  });

  // Chemin le plus sollicité de l'API : aucune requête SQL, la position est enregistrée par lots.
  socket.on("cleaner:update_location", (payload, ack) => {
    const parsed = locationUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      ack?.({ ok: false, message: "Coordonnées invalides." });
      return;
    }
    const { bookingId, lat, lng } = parsed.data;
    if (!missions.isAssignedTo(bookingId, userId)) {
      ack?.({ ok: false, message: "La mission n'est pas en cours : position non diffusée." });
      return;
    }
    presence.move(userId, { lat, lng });
    socket.to(SOCKET_ROOMS.booking(bookingId)).volatile.emit("cleaner:location_updated", {
      bookingId,
      cleanerId: userId,
      lat,
      lng,
      at: new Date().toISOString(),
    });
    ack?.({ ok: true });
  });
}
