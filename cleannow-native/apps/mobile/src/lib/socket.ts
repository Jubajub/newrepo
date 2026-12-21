import { io, type Socket } from "socket.io-client";
import type { ClientToServerEvents, ServerToClientEvents, SocketAck } from "@cleannow/shared";
import { API_URL } from "../config/api";
import { useConnection } from "../store/connection";
import { useSession } from "../store/session";
import { refreshAccessToken } from "./http";

export type CleanNowSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: CleanNowSocket | null = null;
let authFailures = 0;

/** Ouvre (ou réutilise) la connexion temps réel. Le jeton est relu à chaque (re)connexion. */
export function connectSocket(): CleanNowSocket {
  if (socket) {
    if (!socket.connected) socket.connect();
    return socket;
  }
  const { setStatus } = useConnection.getState();
  setStatus("connecting");

  const s: CleanNowSocket = io(API_URL, {
    transports: ["websocket"],
    reconnection: true,
    reconnectionDelay: 1_000,
    reconnectionDelayMax: 8_000,
    timeout: 10_000,
    auth: (cb) => cb({ token: useSession.getState().tokens?.accessToken ?? "" }),
  });

  s.on("connect", () => {
    authFailures = 0;
    useConnection.getState().setStatus("connected");
  });
  s.on("disconnect", (reason) => {
    // Déconnexion volontaire (déconnexion utilisateur) : pas de bannière d'erreur.
    if (reason === "io client disconnect") {
      useConnection.getState().setStatus("idle");
      return;
    }
    useConnection.getState().setStatus("reconnecting", "Connexion perdue, reconnexion…");
    // Le serveur a fermé la connexion : socket.io ne se reconnecte pas seul dans ce cas.
    if (reason === "io server disconnect") s.connect();
  });
  s.io.on("reconnect_attempt", () => {
    useConnection.getState().setStatus("reconnecting", "Connexion perdue, reconnexion…");
  });
  s.on("connect_error", (err) => {
    const isAuth = /jeton|session|authentification/i.test(err.message);
    if (isAuth && authFailures < 2) {
      authFailures += 1;
      refreshAccessToken().then(
        (fresh) => {
          if (fresh) s.connect();
          else useConnection.getState().setStatus("error", "Session expirée : reconnectez-vous.");
        },
        () => setTimeout(() => s.connect(), 3_000),
      );
      return;
    }
    useConnection.getState().setStatus("reconnecting", "Serveur injoignable, nouvelle tentative…");
  });

  socket = s;
  return s;
}

export function getSocket(): CleanNowSocket | null {
  return socket;
}

export function disconnectSocket(): void {
  if (!socket) return;
  socket.removeAllListeners();
  socket.io.removeAllListeners();
  socket.disconnect();
  socket = null;
  useConnection.getState().setStatus("idle");
}

/** Émission avec accusé de réception et délai maximal. */
export function emitWithAck(
  event: "cleaner:update_location",
  payload: { bookingId: string; lat: number; lng: number },
): Promise<SocketAck>;
export function emitWithAck(event: "booking:join", payload: { bookingId: string }): Promise<SocketAck>;
export function emitWithAck(
  event: "cleaner:update_location" | "booking:join",
  payload: { bookingId: string; lat?: number; lng?: number },
): Promise<SocketAck> {
  const s = socket;
  if (!s || !s.connected) return Promise.resolve({ ok: false, message: "Hors connexion temps réel." });
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ ok: false, message: "Pas de réponse du serveur temps réel." }), 5_000);
    const done = (res: SocketAck) => {
      clearTimeout(timer);
      resolve(res);
    };
    if (event === "booking:join") {
      s.emit("booking:join", { bookingId: payload.bookingId }, done);
    } else {
      s.emit("cleaner:update_location", { bookingId: payload.bookingId, lat: payload.lat ?? 0, lng: payload.lng ?? 0 }, done);
    }
  });
}
