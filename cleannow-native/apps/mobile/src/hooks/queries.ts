import { useInfiniteQuery, useMutation, useQuery } from "@tanstack/react-query";
import type { AvailabilityInput, BookingStatus, CleanerPublicDTO, LatLng, MessageDTO } from "@cleannow/shared";
import { api } from "../lib/api";
import { addMessage, applyBooking, forgetBooking, keys, removeRequest } from "../lib/bookingCache";
import { errorMessage } from "../lib/http";
import { queryClient } from "../lib/queryClient";
import { useConnection } from "../store/connection";
import { showToast } from "../store/feedback";
import { useSession } from "../store/session";

const FALLBACK_POLL_MS = 10_000;

/** Interroge régulièrement le serveur, mais seulement quand le temps réel est coupé. */
function useFallbackPoll(): number | false {
  return useConnection((s) => s.status !== "connected") ? FALLBACK_POLL_MS : false;
}

export const reportError = (title: string) => (error: unknown) =>
  showToast({ tone: "danger", title, message: errorMessage(error) });

/* ---------- Réservations ---------- */

export function useActiveBookings() {
  return useQuery({
    queryKey: keys.active,
    queryFn: async () => (await api.bookings("active")).items,
    refetchInterval: useFallbackPoll(),
  });
}

export function usePastBookings(enabled = true) {
  return useInfiniteQuery({
    queryKey: keys.past,
    queryFn: ({ pageParam }) => api.bookings("past", pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.nextCursor,
    enabled,
  });
}

export function useBooking(id: string) {
  return useQuery({
    queryKey: keys.booking(id),
    queryFn: () => api.booking(id),
    enabled: id.length > 0,
    refetchInterval: useFallbackPoll(),
  });
}

export function useCreateBooking() {
  return useMutation({ mutationFn: api.createBooking, onSuccess: applyBooking });
}

export function useSetStatus(id: string) {
  return useMutation({
    mutationFn: (status: BookingStatus) => api.setStatus(id, status),
    onSuccess: applyBooking,
    onError: (error) => {
      reportError("Action impossible")(error);
      void queryClient.invalidateQueries({ queryKey: keys.booking(id) });
    },
  });
}

export function useCreateReview(bookingId: string) {
  return useMutation({
    mutationFn: api.createReview,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: keys.booking(bookingId) }),
        queryClient.invalidateQueries({ queryKey: keys.past }),
      ]),
  });
}

/* ---------- Côté client ---------- */

export function useNearbyCleaners(point: LatLng | null) {
  return useQuery({
    queryKey: point ? keys.nearby(point) : ["nearby", "none"],
    queryFn: () => (point ? api.nearbyCleaners(point) : []),
    enabled: point !== null,
    refetchInterval: 20_000,
    staleTime: 10_000,
    gcTime: 5 * 60_000,
  });
}

export function useCleaner(id: string) {
  return useQuery({ queryKey: keys.cleaner(id), queryFn: () => api.cleaner(id), enabled: id.length > 0 });
}

export function useFavorites(enabled = true) {
  return useQuery({ queryKey: keys.favorites, queryFn: api.favorites, enabled, staleTime: 5 * 60_000 });
}

export function useToggleFavorite(cleanerId: string) {
  const key = keys.cleaner(cleanerId);
  const paint = (isFavorite: boolean) =>
    queryClient.setQueryData<CleanerPublicDTO>(key, (profile) => profile && { ...profile, isFavorite });
  return useMutation({
    mutationFn: (on: boolean) => api.setFavorite(cleanerId, on),
    // Le cœur réagit tout de suite ; il revient en arrière si le serveur refuse.
    onMutate: (on) => void paint(on),
    onError: (error, on) => {
      paint(!on);
      reportError("Favori non enregistré")(error);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: keys.favorites }),
  });
}

/* ---------- Côté prestataire ---------- */

export function useRadar(enabled: boolean) {
  const poll = useFallbackPoll();
  return useQuery({ queryKey: keys.radar, queryFn: api.radar, enabled, refetchInterval: poll === false ? 60_000 : poll });
}

export function useStats() {
  return useQuery({ queryKey: keys.stats, queryFn: api.stats });
}

export function useAvailability() {
  return useMutation({
    mutationFn: (input: AvailabilityInput) => api.setAvailability(input),
    onSuccess: async (cleanerProfile) => {
      const { user, setUser } = useSession.getState();
      if (user) setUser({ ...user, cleanerProfile });
      if (cleanerProfile.isAvailable) await queryClient.invalidateQueries({ queryKey: keys.radar });
      else queryClient.setQueryData(keys.radar, []);
    },
    onError: reportError("Changement non enregistré"),
  });
}

export function useAcceptRequest() {
  return useMutation({
    mutationFn: api.accept,
    onSuccess: (booking) => {
      removeRequest(booking.id);
      applyBooking(booking);
    },
    onError: (error) => {
      reportError("Mission non attribuée")(error);
      void queryClient.invalidateQueries({ queryKey: keys.radar });
    },
  });
}

export function useDeclineRequest() {
  return useMutation({
    mutationFn: api.decline,
    onMutate: removeRequest,
    onError: (error) => {
      reportError("Demande non ignorée")(error);
      void queryClient.invalidateQueries({ queryKey: keys.radar });
    },
  });
}

export function useReleaseMission(id: string) {
  return useMutation({
    mutationFn: () => api.release(id),
    onSuccess: () => forgetBooking(id),
    onError: reportError("Désistement impossible"),
  });
}

/* ---------- Messagerie ---------- */

export function useMessages(bookingId: string) {
  return useQuery({
    queryKey: keys.messages(bookingId),
    queryFn: () => api.messages(bookingId),
    enabled: bookingId.length > 0,
    refetchInterval: useFallbackPoll(),
  });
}

/** Le message s'affiche immédiatement ; il est retiré et rendu à la saisie si l'envoi échoue. */
export function useSendMessage(bookingId: string, onFailed: (body: string) => void) {
  const senderId = useSession((s) => s.user?.id ?? "");
  return useMutation({
    mutationFn: (body: string) => api.sendMessage(bookingId, body),
    onMutate: (body) => {
      const id = `envoi-${Date.now()}`;
      addMessage({ id, bookingId, senderId, body, createdAt: new Date().toISOString(), readAt: null });
      return { id };
    },
    onSuccess: (message, _body, sent) => addMessage(message, sent.id),
    onError: (error, body, sent) => {
      queryClient.setQueryData<MessageDTO[]>(keys.messages(bookingId), (list) => list?.filter((m) => m.id !== sent?.id));
      onFailed(body);
      reportError("Message non envoyé")(error);
    },
  });
}
