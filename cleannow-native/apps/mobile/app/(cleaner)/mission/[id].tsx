import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Car, CircleCheck, ChevronDown, Navigation, Phone, Play, Route, X } from "lucide-react-native";
import {
  BOOKING_STATUS_LABELS,
  describeOptions,
  estimateEtaMinutes,
  formatEuros,
  haversineKm,
  nextCleanerStatus,
  type BookingDTO,
  type BookingStatus,
  type LatLng,
} from "@cleannow/shared";
import { LeafletMap, type MapMarker } from "../../../src/components/LeafletMap";
import { ProgressSteps } from "../../../src/components/ProgressSteps";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { Button, Card, ErrorState, InlineNotice, LoadingState } from "../../../src/components/ui";
import { getCurrentCoords } from "../../../src/hooks/useCurrentLocation";
import { useBookingRoom, useSocketEvent } from "../../../src/hooks/useSocket";
import { useTripSimulation } from "../../../src/hooks/useTripSimulation";
import { api, queryKeys } from "../../../src/lib/api";
import { formatDateTime, formatDistance, initials } from "../../../src/lib/format";
import { errorMessage } from "../../../src/lib/http";
import { emitWithAck } from "../../../src/lib/socket";
import { confirmAction, notify } from "../../../src/lib/dialogs";
import { colors, radius, spacing } from "../../../src/theme";

const ACTION_LABELS: Partial<Record<BookingStatus, string>> = {
  ON_THE_WAY: "Je suis en route",
  IN_PROGRESS: "Démarrer le ménage",
  COMPLETED: "Terminer la mission",
};

/** Au-delà de cette distance, la position GPS réelle est ignorée (ex. émulateur localisé à l'étranger). */
const MAX_REAL_GPS_KM = 50;

export default function MissionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = typeof id === "string" ? id : "";
  const queryClient = useQueryClient();
  const [myPos, setMyPos] = useState<LatLng | null>(null);

  const booking = useQuery({
    queryKey: queryKeys.booking(bookingId),
    queryFn: () => api.booking(bookingId),
    enabled: bookingId.length > 0,
    refetchInterval: 30_000,
  });
  const data = booking.data;
  useBookingRoom(bookingId);

  const applyUpdate = (updated: BookingDTO) => {
    if (updated.id !== bookingId) return;
    queryClient.setQueryData(queryKeys.booking(bookingId), updated);
    void queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
    void queryClient.invalidateQueries({ queryKey: queryKeys.cleanerStats });
  };
  useSocketEvent("booking:status_changed", applyUpdate);

  // Position de départ : dernière position connue du profil, sinon GPS.
  useEffect(() => {
    if (myPos || !data) return;
    if (data.cleaner?.currentLat != null && data.cleaner.currentLng != null) {
      setMyPos({ lat: data.cleaner.currentLat, lng: data.cleaner.currentLng });
    } else {
      void getCurrentCoords().then((r) => setMyPos(r.coords));
    }
  }, [data, myPos]);

  const advance = useMutation({
    mutationFn: (status: BookingStatus) => api.updateBookingStatus(bookingId, status),
    onSuccess: applyUpdate,
    onError: (err) => notify("Action impossible", errorMessage(err)),
  });

  const simulation = useTripSimulation(
    bookingId,
    (p) => setMyPos(p),
    () => notify("Arrivé à destination", "Vous pouvez démarrer le ménage."),
  );

  // Suivi GPS réel pendant le trajet (si la simulation n'est pas active et que la position est plausible).
  const status = data?.status;
  const destLat = data?.lat;
  const destLng = data?.lng;
  const simulating = simulation.running;
  useEffect(() => {
    if (status !== "ON_THE_WAY" || simulating || destLat === undefined || destLng === undefined) return undefined;
    let subscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    void (async () => {
      const permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted || cancelled) return;
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 5_000 },
        (loc) => {
          const p = { lat: loc.coords.latitude, lng: loc.coords.longitude };
          if (haversineKm(p, { lat: destLat, lng: destLng }) > MAX_REAL_GPS_KM) return;
          setMyPos(p);
          void emitWithAck("cleaner:update_location", { bookingId, lat: p.lat, lng: p.lng });
        },
      );
      if (cancelled) subscription.remove();
    })();
    return () => {
      cancelled = true;
      subscription?.remove();
    };
  }, [status, simulating, destLat, destLng, bookingId]);

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/radar"))} hitSlop={10} accessibilityRole="button" accessibilityLabel="Retour">
      <ChevronDown size={24} color={colors.text} style={{ transform: [{ rotate: "90deg" }] }} />
    </Pressable>
  );

  if (booking.isLoading) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Mission" left={back} />
        <LoadingState message="Chargement de la mission…" />
      </View>
    );
  }
  if (booking.isError || !data) {
    return (
      <View style={styles.root}>
        <ScreenHeader title="Mission" left={back} />
        <ErrorState message={booking.error ? errorMessage(booking.error) : "Mission introuvable."} onRetry={() => void booking.refetch()} />
      </View>
    );
  }

  const destination = { lat: data.lat, lng: data.lng };
  const next = nextCleanerStatus(data.status);
  const isLive = data.status === "ACCEPTED" || data.status === "ON_THE_WAY" || data.status === "IN_PROGRESS";
  const canSimulate = data.status === "ACCEPTED" || data.status === "ON_THE_WAY";
  const distance = myPos ? haversineKm(myPos, destination) : null;

  const markers: MapMarker[] = [{ id: "client", lat: data.lat, lng: data.lng, kind: "destination", label: `Chez ${data.client.fullName}` }];
  if (myPos && isLive) markers.push({ id: "me", lat: myPos.lat, lng: myPos.lng, kind: "active", initials: "Moi", label: "Ma position" });

  const startSimulation = async () => {
    if (!myPos) return;
    if (data.status === "ACCEPTED") {
      try {
        applyUpdate(await api.updateBookingStatus(bookingId, "ON_THE_WAY"));
      } catch (err) {
        notify("Action impossible", errorMessage(err));
        return;
      }
    }
    // Si l'on est déjà sur place, on repart d'un point situé ~2 km plus loin pour une démo lisible.
    const from = haversineKm(myPos, destination) < 0.3 ? { lat: destination.lat + 0.015, lng: destination.lng - 0.012 } : myPos;
    simulation.start(from, destination);
  };

  const onAdvance = () => {
    if (!next) return;
    if (next === "COMPLETED") {
      confirmAction({
        title: "Terminer la mission ?",
        message: "Le paiement du client sera encaissé.",
        confirmLabel: "Terminer",
        onConfirm: () => advance.mutate(next),
      });
      return;
    }
    simulation.stop();
    advance.mutate(next);
  };

  const confirmCancel = () =>
    confirmAction({
      title: "Annuler la mission ?",
      message: "Le client sera prévenu et remboursé.",
      confirmLabel: "Oui, annuler",
      cancelLabel: "Non",
      destructive: true,
      onConfirm: () => {
        simulation.stop();
        advance.mutate("CANCELLED");
      },
    });

  const options = describeOptions(data.options);

  return (
    <View style={styles.root}>
      <ScreenHeader title="Mission active" subtitle={BOOKING_STATUS_LABELS[data.status]} left={back} />
      <View style={styles.map}>
        <LeafletMap
          markers={markers}
          route={myPos && isLive && data.status !== "IN_PROGRESS" ? [myPos, destination] : null}
          fitKey={`${data.status}-${myPos ? "p" : "n"}`}
        />
        {distance !== null && isLive && data.status !== "IN_PROGRESS" ? (
          <View style={styles.eta}>
            <Route size={16} color={colors.white} />
            <Text style={styles.etaText}>
              {formatDistance(Math.round(distance * 10) / 10)} · ~{estimateEtaMinutes(distance)} min
            </Text>
          </View>
        ) : null}
      </View>

      <ScrollView style={styles.panel} contentContainerStyle={styles.panelContent}>
        <ProgressSteps status={data.status} />

        <Card style={styles.clientCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(data.client.fullName)}</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.name}>{data.client.fullName}</Text>
            <Text style={styles.address} numberOfLines={2}>{data.address}</Text>
          </View>
          <Pressable
            onPress={() => void Linking.openURL(`tel:${data.client.phone.replace(/\s/g, "")}`)}
            style={styles.callBtn}
            accessibilityRole="button"
            accessibilityLabel="Appeler le client"
          >
            <Phone size={20} color={colors.white} />
          </Pressable>
        </Card>

        <Card style={styles.details}>
          <Row label="Quand" value={data.scheduledAt ? formatDateTime(data.scheduledAt) : "Immédiat"} />
          <Row label="Durée" value={`${data.durationHours} h`} />
          {options.length > 0 ? <Row label="Options" value={options.join(", ")} /> : null}
          <Row label="Gain net" value={formatEuros(data.cleanerPayout)} strong />
        </Card>

        {simulation.error ? <InlineNotice tone="danger" message={simulation.error} /> : null}
        {simulation.running ? (
          <InlineNotice tone="info" message={`Simulation du trajet en cours… ${Math.round(simulation.progress * 100)} % (position envoyée toutes les 2 s)`} />
        ) : null}

        {next && ACTION_LABELS[next] ? (
          <Button
            title={ACTION_LABELS[next] ?? ""}
            size="lg"
            onPress={onAdvance}
            loading={advance.isPending}
            icon={next === "ON_THE_WAY" ? <Navigation size={18} color={colors.white} /> : next === "IN_PROGRESS" ? <Play size={18} color={colors.white} /> : <CircleCheck size={18} color={colors.white} />}
          />
        ) : null}

        {canSimulate ? (
          simulation.running ? (
            <Button title="Arrêter la simulation" variant="secondary" onPress={simulation.stop} icon={<X size={18} color={colors.primaryDark} />} />
          ) : (
            <Button
              title={data.status === "ACCEPTED" ? "Simuler mon trajet (passe « en route »)" : "Simuler mon trajet"}
              variant="secondary"
              onPress={() => void startSimulation()}
              disabled={!myPos || advance.isPending}
              icon={<Car size={18} color={colors.primaryDark} />}
            />
          )
        ) : null}

        {data.status === "COMPLETED" ? (
          <Card style={styles.done}>
            <CircleCheck size={36} color={colors.primary} />
            <Text style={styles.doneTitle}>Mission terminée</Text>
            <Text style={styles.muted}>{formatEuros(data.cleanerPayout)} ajoutés à vos revenus.</Text>
            <Button title="Retour au radar" onPress={() => router.replace("/radar")} />
          </Card>
        ) : null}
        {data.status === "CANCELLED" ? (
          <Card style={styles.done}>
            <Text style={styles.doneTitle}>Mission annulée</Text>
            <Button title="Retour au radar" onPress={() => router.replace("/radar")} />
          </Card>
        ) : null}

        {isLive ? <Button title="Annuler la mission" variant="danger" onPress={confirmCancel} disabled={advance.isPending} /> : null}
      </ScrollView>
    </View>
  );
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, strong && styles.rowStrong]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  map: { height: "40%" },
  eta: {
    position: "absolute",
    top: spacing.md,
    left: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.pill,
  },
  etaText: { color: colors.white, fontWeight: "800" },
  panel: { flex: 1 },
  panelContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  clientCard: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.info, alignItems: "center", justifyContent: "center" },
  avatarText: { color: colors.white, fontWeight: "800", fontSize: 16 },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  address: { color: colors.textMuted, fontSize: 13 },
  muted: { color: colors.textMuted, fontSize: 13, textAlign: "center" },
  callBtn: { backgroundColor: colors.primary, padding: 12, borderRadius: radius.pill },
  details: { gap: spacing.md },
  row: { flexDirection: "row", justifyContent: "space-between", gap: spacing.md },
  rowLabel: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  rowValue: { color: colors.text, fontSize: 14, flexShrink: 1, textAlign: "right" },
  rowStrong: { fontSize: 17, fontWeight: "800" },
  done: { alignItems: "center", gap: spacing.sm },
  doneTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
});
