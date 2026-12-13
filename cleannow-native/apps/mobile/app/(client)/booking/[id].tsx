import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { BadgeCheck, ChevronDown, Clock, Phone, Star } from "lucide-react-native";
import {
  BOOKING_STATUS_LABELS,
  clientCanCancel,
  describeOptions,
  estimateEtaMinutes,
  formatEuros,
  haversineKm,
  PAYMENT_STATUS_LABELS,
  type BookingDTO,
  type LatLng,
} from "@cleannow/shared";
import { LeafletMap, type MapMarker } from "../../../src/components/LeafletMap";
import { ProgressSteps } from "../../../src/components/ProgressSteps";
import { ReviewModal } from "../../../src/components/ReviewModal";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { StarRating } from "../../../src/components/StarRating";
import { StatusBadge } from "../../../src/components/StatusBadge";
import { Button, Card, ErrorState, InlineNotice, LoadingState } from "../../../src/components/ui";
import { useBookingRoom, useSocketEvent } from "../../../src/hooks/useSocket";
import { api, queryKeys } from "../../../src/lib/api";
import { formatDateTime, formatDistance, formatTime, initials } from "../../../src/lib/format";
import { errorMessage } from "../../../src/lib/http";
import { confirmAction, notify } from "../../../src/lib/dialogs";
import { colors, radius, spacing } from "../../../src/theme";

const STATUS_MESSAGES: Record<BookingDTO["status"], string> = {
  PENDING: "Nous recherchons un prestataire disponible près de chez vous…",
  ACCEPTED: "Votre prestataire a accepté la mission et se prépare.",
  ON_THE_WAY: "Votre prestataire est en route !",
  IN_PROGRESS: "Le ménage est en cours.",
  COMPLETED: "Mission terminée. Merci d'avoir choisi CleanNow !",
  CANCELLED: "Cette réservation a été annulée.",
};

export default function BookingTrackingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = typeof id === "string" ? id : "";
  const queryClient = useQueryClient();
  const [cleanerPos, setCleanerPos] = useState<LatLng | null>(null);
  const [lastPing, setLastPing] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewDismissed, setReviewDismissed] = useState(false);

  const booking = useQuery({
    queryKey: queryKeys.booking(bookingId),
    queryFn: () => api.booking(bookingId),
    enabled: bookingId.length > 0,
    // Filet de sécurité si un événement temps réel est manqué pendant une coupure.
    refetchInterval: 30_000,
  });

  useBookingRoom(bookingId);

  const applyUpdate = (updated: BookingDTO) => {
    if (updated.id !== bookingId) return;
    queryClient.setQueryData(queryKeys.booking(bookingId), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
  };
  useSocketEvent("booking:accepted", applyUpdate);
  useSocketEvent("booking:status_changed", applyUpdate);
  useSocketEvent("cleaner:location_updated", (payload) => {
    if (payload.bookingId !== bookingId) return;
    setCleanerPos({ lat: payload.lat, lng: payload.lng });
    setLastPing(payload.at);
  });

  const data = booking.data;

  // Position initiale connue du prestataire (avant le premier événement temps réel).
  useEffect(() => {
    if (!cleanerPos && data?.cleaner?.currentLat != null && data.cleaner.currentLng != null) {
      setCleanerPos({ lat: data.cleaner.currentLat, lng: data.cleaner.currentLng });
    }
  }, [data, cleanerPos]);

  // Ouverture automatique de la notation dès que la mission est terminée.
  useEffect(() => {
    if (data?.status === "COMPLETED" && !data.review && !reviewDismissed) setReviewOpen(true);
  }, [data?.status, data?.review, reviewDismissed]);

  const cancel = useMutation({
    mutationFn: () => api.updateBookingStatus(bookingId, "CANCELLED"),
    onSuccess: applyUpdate,
    onError: (err) => notify("Annulation impossible", errorMessage(err)),
  });

  const review = useMutation({
    mutationFn: api.createReview,
    onSuccess: async () => {
      setReviewOpen(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.booking(bookingId) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
    },
  });

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/history"))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Retour">
      <ChevronDown size={24} color={colors.text} style={{ transform: [{ rotate: "90deg" }] }} />
    </Pressable>
  );

  if (booking.isLoading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Suivi en direct" left={back} />
        <LoadingState message="Chargement de la réservation…" />
      </View>
    );
  }
  if (booking.isError || !data) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Suivi en direct" left={back} />
        <ErrorState message={booking.error ? errorMessage(booking.error) : "Réservation introuvable."} onRetry={() => void booking.refetch()} />
      </View>
    );
  }

  const destination = { lat: data.lat, lng: data.lng };
  const showCleaner = cleanerPos !== null && ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"].includes(data.status);
  const distance = showCleaner && cleanerPos ? haversineKm(cleanerPos, destination) : null;

  const markers: MapMarker[] = [{ id: "home", lat: data.lat, lng: data.lng, kind: "client", label: "Votre adresse" }];
  if (showCleaner && cleanerPos && data.cleaner) {
    markers.push({ id: "cleaner", lat: cleanerPos.lat, lng: cleanerPos.lng, kind: "active", initials: initials(data.cleaner.fullName), label: data.cleaner.fullName });
  }

  const confirmCancel = () =>
    confirmAction({
      title: "Annuler la réservation ?",
      message: "L'empreinte bancaire sera libérée immédiatement.",
      confirmLabel: "Oui, annuler",
      cancelLabel: "Non",
      destructive: true,
      onConfirm: () => cancel.mutate(),
    });

  const options = describeOptions(data.options);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Suivi en direct" subtitle={BOOKING_STATUS_LABELS[data.status]} left={back} />
      <View style={styles.map}>
        <LeafletMap markers={markers} route={showCleaner && cleanerPos ? [cleanerPos, destination] : null} fitKey={`${data.status}-${showCleaner ? "c" : "n"}`} />
      </View>
      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        <ProgressSteps status={data.status} />
        <Text style={styles.statusMessage}>{STATUS_MESSAGES[data.status]}</Text>

        {data.status === "ON_THE_WAY" && distance !== null ? (
          <InlineNotice
            tone="info"
            message={`À ${formatDistance(Math.round(distance * 10) / 10)} · arrivée estimée dans ~${estimateEtaMinutes(distance)} min${lastPing ? ` (position reçue à ${formatTime(lastPing)})` : ""}`}
          />
        ) : null}

        {data.cleaner ? (
          <Card style={styles.cleanerCard}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(data.cleaner.fullName)}</Text>
            </View>
            <View style={styles.flex}>
              <View style={styles.nameRow}>
                <Text style={styles.name}>{data.cleaner.fullName}</Text>
                {data.cleaner.verified ? <BadgeCheck size={16} color={colors.primary} /> : null}
              </View>
              <View style={styles.nameRow}>
                <Star size={14} color={colors.accent} fill={colors.accent} />
                <Text style={styles.muted}>{data.cleaner.ratingAvg !== null ? data.cleaner.ratingAvg.toFixed(1) : "Nouveau"}</Text>
              </View>
            </View>
            <Pressable
              onPress={() => void Linking.openURL(`tel:${data.cleaner?.phone.replace(/\s/g, "") ?? ""}`)}
              style={styles.callBtn}
              accessibilityRole="button"
              accessibilityLabel="Appeler le prestataire"
            >
              <Phone size={20} color={colors.white} />
            </Pressable>
          </Card>
        ) : null}

        <Card style={styles.details}>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Statut</Text>
            <StatusBadge status={data.status} />
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Adresse</Text>
            <Text style={styles.detailValue}>{data.address}</Text>
          </View>
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Quand</Text>
            <View style={styles.nameRow}>
              <Clock size={14} color={colors.textMuted} />
              <Text style={styles.detailValue}>{data.scheduledAt ? formatDateTime(data.scheduledAt) : "Dès que possible"} · {data.durationHours} h</Text>
            </View>
          </View>
          {options.length > 0 ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Options</Text>
              <Text style={styles.detailValue}>{options.join(", ")}</Text>
            </View>
          ) : null}
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Total</Text>
            <Text style={styles.total}>{formatEuros(data.totalPrice)}</Text>
          </View>
          {data.payment ? (
            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Paiement</Text>
              <Text style={styles.detailValue}>{PAYMENT_STATUS_LABELS[data.payment.status]} (simulé)</Text>
            </View>
          ) : null}
        </Card>

        {data.review ? (
          <Card style={styles.details}>
            <Text style={styles.detailLabel}>Votre avis</Text>
            <StarRating value={data.review.rating} size={22} />
            {data.review.comment ? <Text style={styles.detailValue}>« {data.review.comment} »</Text> : null}
          </Card>
        ) : null}

        {clientCanCancel(data.status) ? (
          <Button title="Annuler la réservation" variant="danger" onPress={confirmCancel} loading={cancel.isPending} />
        ) : null}
        {data.status === "COMPLETED" && !data.review ? (
          <Button title="Noter la prestation" onPress={() => setReviewOpen(true)} icon={<Star size={18} color={colors.white} />} />
        ) : null}
      </ScrollView>

      {data.status === "COMPLETED" && !data.review ? (
        <ReviewModal
          visible={reviewOpen}
          bookingId={data.id}
          cleanerName={data.cleaner?.fullName ?? "votre prestataire"}
          submitting={review.isPending}
          error={review.error ? errorMessage(review.error) : null}
          onSubmit={(input) => review.mutate(input)}
          onClose={() => {
            setReviewOpen(false);
            setReviewDismissed(true);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  map: { height: "38%" },
  panel: { flex: 1 },
  panelContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  statusMessage: { fontSize: 15, fontWeight: "600", color: colors.text, textAlign: "center" },
  cleanerCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.accent, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  muted: { color: colors.textMuted, fontSize: 13 },
  callBtn: { backgroundColor: colors.primary, padding: 12, borderRadius: radius.pill },
  details: { gap: spacing.md },
  detailRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: spacing.md },
  detailLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  detailValue: { color: colors.text, fontSize: 14, flexShrink: 1, textAlign: "right" },
  total: { color: colors.text, fontSize: 17, fontWeight: "800" },
});
