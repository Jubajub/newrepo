import { useEffect, useRef } from "react";
import type { ServerToClientEvents } from "@cleannow/shared";
import { emitWithAck, getSocket } from "../lib/socket";
import { useConnection } from "../store/connection";

/** Abonnement typé à un événement serveur, ré-attaché automatiquement si le socket est recréé. */
export function useSocketEvent<E extends keyof ServerToClientEvents>(event: E, handler: ServerToClientEvents[E]): void {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  const status = useConnection((s) => s.socketStatus);
  const hasSocket = status !== "idle";

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !hasSocket) return undefined;
    const listener = ((...args: Parameters<ServerToClientEvents[E]>) => {
      const current = handlerRef.current as (...a: Parameters<ServerToClientEvents[E]>) => void;
      current(...args);
    }) as ServerToClientEvents[E];
    socket.on(event, listener as never);
    return () => {
      socket.off(event, listener as never);
    };
  }, [event, hasSocket]);
}

/** Rejoint la room `booking:<id>` et la rejoint de nouveau après chaque reconnexion. */
export function useBookingRoom(bookingId: string | undefined): void {
  const status = useConnection((s) => s.socketStatus);
  useEffect(() => {
    if (!bookingId || status !== "connected") return undefined;
    void emitWithAck("booking:join", { bookingId });
    return () => {
      getSocket()?.emit("booking:leave", { bookingId });
    };
  }, [bookingId, status]);
}
