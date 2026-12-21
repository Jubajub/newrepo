import { router, usePathname } from "expo-router";
import { useEffect, useEffectEvent } from "react";
import { Vibration } from "react-native";
import { formatEuros, isAssignedStatus, type BookingDTO, type MessageDTO, type ServerToClientEvents } from "@cleannow/shared";
import { addMessage, addRequest, applyBooking, keys, removeRequest, setUnread } from "../lib/bookingCache";
import { firstName, formatDistance } from "../lib/format";
import { queryClient } from "../lib/queryClient";
import { emitWithAck, getSocket } from "../lib/socket";
import { useConnection } from "../store/connection";
import { showToast, type Toast } from "../store/feedback";
import { useLive } from "../store/live";
import { useSession } from "../store/session";

const TYPING_TIMEOUT_MS = 3_000;
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

function clientNews(b: BookingDTO): Omit<Toast, "id"> | null {
  const name = b.cleaner ? firstName(b.cleaner.fullName) : "Votre prestataire";
  switch (b.status) {
    case "ACCEPTED":
      return { tone: "success", title: `${name} a accepté votre demande` };
    case "ON_THE_WAY":
      return { tone: "info", title: `${name} est en route` };
    case "IN_PROGRESS":
      return { tone: "info", title: `${name} a commencé le ménage` };
    case "COMPLETED":
      return { tone: "success", title: "Ménage terminé", message: `Donnez votre avis sur ${name}.` };
    case "PENDING":
      return { tone: "sun", title: "Nouvelle recherche en cours", message: "Votre demande est proposée à d'autres prestataires." };
    case "CANCELLED":
      return b.timeline.at(-1)?.type === "EXPIRED"
        ? { tone: "danger", title: "Aucun prestataire disponible", message: "Votre demande a expiré, vous n'êtes pas débité." }
        : null;
  }
}

function newsFor(b: BookingDTO, isCleaner: boolean): Omit<Toast, "id"> | null {
  if (!isCleaner) return clientNews(b);
  return b.status === "CANCELLED" ? { tone: "danger", title: "Mission annulée par le client", message: b.address } : null;
}

/**
 * Point d'entrée unique du temps réel : chaque événement met à jour le cache partagé,
 * puis prévient l'utilisateur si l'écran concerné n'est pas affiché.
 */
export function useRealtime(): void {
  const pathname = usePathname();
  const status = useConnection((s) => s.status);
  const userId = useSession((s) => s.user?.id);
  const isCleaner = useSession((s) => s.user?.role === "CLEANER");
  const hasSocket = status !== "idle" && userId !== undefined;

  const onBooking = useEffectEvent((booking: BookingDTO) => {
    const known = queryClient.getQueryData<BookingDTO>(keys.booking(booking.id));
    applyBooking(booking);
    // Confirmation d'une action faite sur cet appareil : l'écran la montre déjà.
    if (known?.status === booking.status) return;
    const path = `${isCleaner ? "/mission" : "/booking"}/${booking.id}`;
    const news = newsFor(booking, isCleaner);
    if (news && pathname !== path) showToast({ ...news, action: { label: "Voir", onPress: () => router.navigate(path) } });
  });

  const onMessage = useEffectEvent((message: MessageDTO) => {
    const { bookingId, senderId, body } = message;
    addMessage(message);
    if (senderId === userId) return;
    useLive.getState().setTyping(bookingId, false);
    if (useLive.getState().openChat === bookingId) return;
    setUnread(bookingId, (n) => n + 1);
    showToast({
      tone: "info",
      title: "Nouveau message",
      message: body,
      action: { label: "Répondre", onPress: () => router.navigate(`/chat/${bookingId}`) },
    });
  });

  const onRequest = useEffectEvent((...[request]: Parameters<ServerToClientEvents["booking:new_request"]>) => {
    addRequest(request);
    Vibration.vibrate(200);
    if (pathname === "/radar") return;
    showToast({
      tone: "sun",
      title: `Nouvelle demande : ${formatEuros(request.cleanerPayout)}`,
      message: `${request.durationHours} h à ${formatDistance(request.distanceKm)}`,
      action: { label: "Voir", onPress: () => router.navigate("/radar") },
    });
  });

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !hasSocket) return undefined;
    const live = useLive.getState();

    const handlers: Partial<ServerToClientEvents> = {
      "booking:new_request": (request) => onRequest(request),
      "booking:taken": ({ bookingId }) => removeRequest(bookingId),
      "booking:accepted": (booking) => onBooking(booking),
      "booking:status_changed": (booking) => onBooking(booking),
      "cleaner:location_updated": ({ bookingId, lat, lng }) => live.setPosition(bookingId, { lat, lng }),
      "message:new": (message) => onMessage(message),
      "message:read": ({ bookingId, readerId, readAt }) =>
        queryClient.setQueryData<MessageDTO[]>(keys.messages(bookingId), (list) =>
          list?.map((m) => (m.senderId !== readerId && m.readAt === null ? { ...m, readAt } : m)),
        ),
      "message:typing": ({ bookingId }) => {
        live.setTyping(bookingId, true);
        clearTimeout(typingTimers.get(bookingId));
        typingTimers.set(bookingId, setTimeout(() => live.setTyping(bookingId, false), TYPING_TIMEOUT_MS));
      },
    };
    // Après une longue coupure, des événements ont pu être perdus : les écrans affichés sont rechargés.
    let connectedOnce = socket.connected;
    const onConnect = () => {
      if (connectedOnce && !socket.recovered) void queryClient.invalidateQueries();
      connectedOnce = true;
    };

    const entries = Object.entries(handlers) as [keyof ServerToClientEvents, never][];
    for (const [event, handler] of entries) socket.on(event, handler);
    socket.on("connect", onConnect);
    return () => {
      for (const [event, handler] of entries) socket.off(event, handler);
      socket.off("connect", onConnect);
    };
  }, [hasSocket]);
}

/** Rejoint la room d'une réservation tant que l'écran est affiché, y compris après une reconnexion. */
export function useBookingRoom(bookingId: string, status: BookingDTO["status"] | undefined): void {
  const connected = useConnection((s) => s.status === "connected");
  const live = status !== undefined && isAssignedStatus(status);
  useEffect(() => {
    if (!connected || !live) return;
    void emitWithAck("booking:join", { bookingId });
  }, [bookingId, connected, live]);
}
