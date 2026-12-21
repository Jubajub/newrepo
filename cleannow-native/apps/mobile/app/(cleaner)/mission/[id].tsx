import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Platform, ScrollView, View } from "react-native";
import {
  cleanerCanRelease,
  describeOptions,
  EARLY_START_MS,
  estimateEtaMinutes,
  formatEuros,
  haversineKm,
  isAssignedStatus,
  nextCleanerStatus,
  RECURRENCE_LABELS,
  type BookingDTO,
  type BookingStatus,
  type LatLng,
} from "@cleannow/shared";
import { PersonCard } from "../../../src/components/booking/PersonCard";
import { InfoLine } from "../../../src/components/booking/PriceLines";
import { Timeline } from "../../../src/components/booking/Timeline";
import { MapView, type MapMarker } from "../../../src/components/map/MapView";
import { Button, Failure, Footer, Header, Rating, Screen, Skeleton, Txt } from "../../../src/components/ui";
import { Car, Check, Navigation, SprayCan } from "../../../src/components/ui/icons";
import { useActiveBookings, useBooking, useReleaseMission, useSetStatus } from "../../../src/hooks/queries";
import { useNow } from "../../../src/hooks/useNow";
import { useBookingRoom } from "../../../src/hooks/useRealtime";
import { firstName, formatDateTime, formatDay, formatDistance, formatTime } from "../../../src/lib/format";
import { getCurrentPosition } from "../../../src/lib/location";
import { confirmAction, showToast } from "../../../src/store/feedback";
import { useLive } from "../../../src/store/live";
import { startTrip, stopTrip, useTrip } from "../../../src/store/trip";
import { makeStyles, space } from "../../../src/theme";

const STEPS: Partial<Record<BookingStatus, { label: string; icon: typeof Car }>> = {
  ON_THE_WAY: { label: "Je pars", icon: Navigation },
  IN_PROGRESS: { label: "Commencer le ménage", icon: SprayCan },
  COMPLETED: { label: "Terminer la mission", icon: Check },
};

/** Ouvre l'application de navigation du téléphone. */
function openDirections({ lat, lng }: LatLng): void {
  const url = Platform.select({
    ios: `http://maps.apple.com/?daddr=${lat},${lng}`,
    android: `google.navigation:q=${lat},${lng}`,
    default: `https://www.openstreetmap.org/directions?to=${lat}%2C${lng}`,
  });
  Linking.openURL(url).catch(() => showToast({ tone: "danger", title: "Aucune application de navigation trouvée" }));
}

function headline(b: BookingDTO, distanceKm: number | null): { title: string; detail: string } {
  const away = distanceKm === null ? "" : `${formatDistance(distanceKm)}, environ ${estimateEtaMinutes(distanceKm)} min`;
  switch (b.status) {
    case "ACCEPTED":
      return b.scheduledAt
        ? { title: `${formatDay(b.startsAt)} à ${formatTime(b.startsAt)}`, detail: `${b.durationHours} h de ménage. ${away}` }
        : { title: "Le client vous attend", detail: away };
    case "ON_THE_WAY":
      return { title: distanceKm === null ? "En route" : `Arrivée dans ${estimateEtaMinutes(distanceKm)} min`, detail: distanceKm === null ? "" : `Encore ${formatDistance(distanceKm)}` };
    case "IN_PROGRESS":
      return { title: "Ménage en cours", detail: `${b.durationHours} h prévues` };
    case "COMPLETED":
      return { title: "Mission terminée", detail: `${formatEuros(b.cleanerPayout)} ajoutés à vos revenus` };
    default:
      return { title: "Mission annulée", detail: "Le créneau est de nouveau libre dans votre agenda." };
  }
}

/** Carte et distance : seule partie redessinée à chaque position. */
function MissionMap({ booking: b, start }: { booking: BookingDTO; start: LatLng | null }) {
  const styles = useStyles();
  const live = useLive((s) => s.positions[b.id]);
  const home = { lat: b.lat, lng: b.lng };
  const travelling = cleanerCanRelease(b.status);
  const position = live ?? start;
  const { title, detail } = headline(b, travelling && position ? haversineKm(position, home) : null);
  const markers: MapMarker[] = [{ id: "home", ...home, kind: "home", label: b.address }];
  if (start && travelling) markers.push({ id: "me", ...start, kind: "live", text: "Moi", label: "Votre position" });
  return (
    <>
      <MapView
        style={styles.map}
        markers={markers}
        live={live ? { id: "me", point: { lat: live.lat, lng: live.lng } } : undefined}
        route={start && travelling ? [start, home] : null}
        fitKey={`${b.status}-${start !== null}`}
      />
      <View style={styles.headline} accessibilityLiveRegion="polite">
        <Txt variant="title">{title}</Txt>
        {detail ? <Txt color="muted">{detail}</Txt> : null}
      </View>
    </>
  );
}

export default function MissionScreen() {
  const styles = useStyles();
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const query = useBooking(id);
  const unread = useActiveBookings().data?.find((b) => b.id === id)?.unreadMessages ?? 0;
  const setStatus = useSetStatus(id);
  const release = useReleaseMission(id);
  const simulating = useTrip((s) => s.bookingId === id);
  const progress = useTrip((s) => (s.bookingId === id ? s.progress : 0));
  const tripError = useTrip((s) => s.error);
  const [gps, setGps] = useState<LatLng | null>(null);
  const booking = query.data;
  const now = useNow(booking?.status === "ACCEPTED", 30_000);
  useBookingRoom(id, booking?.status);

  const { currentLat, currentLng } = booking?.cleaner ?? {};
  const known = currentLat != null && currentLng != null ? { lat: currentLat, lng: currentLng } : null;
  const needsGps = booking !== undefined && isAssignedStatus(booking.status) && known === null;
  useEffect(() => {
    if (needsGps) void getCurrentPosition().then(({ coords }) => setGps(coords));
  }, [needsGps]);

  if (!booking) {
    return (
      <Screen>
        <Header title="Mission" backTo="/agenda" />
        <View style={styles.body}>
          {query.isError ? <Failure error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton rows={4} height={130} />}
        </View>
      </Screen>
    );
  }

  const { client, status, review, scheduledAt, recurrence } = booking;
  const start = known ?? gps;
  const home = { lat: booking.lat, lng: booking.lng };
  const extras = describeOptions(booking.options);
  const next = nextCleanerStatus(status);
  const step = next ? STEPS[next] : undefined;
  const opensAt = scheduledAt ? new Date(booking.startsAt).getTime() - EARLY_START_MS : 0;
  const tooEarly = status === "ACCEPTED" && now < opensAt;
  const busy = setStatus.isPending || release.isPending;

  const advance = async () => {
    if (!next) return;
    if (next === "COMPLETED") {
      const ok = await confirmAction({ title: "Terminer la mission ?", message: `${formatEuros(booking.cleanerPayout)} seront ajoutés à vos revenus.`, confirmLabel: "Terminer" });
      if (!ok) return;
    }
    if (simulating) stopTrip();
    setStatus.mutate(next);
  };

  const simulate = () => {
    if (!start) return;
    if (status === "ON_THE_WAY") startTrip(id, start, home);
    else setStatus.mutate("ON_THE_WAY", { onSuccess: () => startTrip(id, start, home) });
  };

  const withdraw = async () => {
    const ok = await confirmAction({
      title: "Vous désister ?",
      message: `La demande de ${firstName(client.fullName)} sera proposée à d'autres prestataires. Vous ne pourrez plus la reprendre.`,
      confirmLabel: "Me désister",
      cancelLabel: "Garder la mission",
      destructive: true,
    });
    if (!ok) return;
    if (simulating) stopTrip();
    release.mutate(undefined, {
      onSuccess: () => {
        router.dismissTo("/radar");
        showToast({ tone: "info", title: "Mission rendue", message: "Le client est prévenu, la recherche reprend." });
      },
    });
  };

  return (
    <Screen>
      <Header title="Mission" subtitle={booking.address} backTo="/agenda" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <MissionMap booking={booking} start={start} />
        <View style={styles.body}>
          <PersonCard person={client} bookingId={id} reachable={isAssignedStatus(status)} unread={unread} />
          {cleanerCanRelease(status) ? (
            <View style={styles.pair}>
              <Button title="Itinéraire" variant="soft" icon={Navigation} style={styles.flex} onPress={() => openDirections(home)} />
              <Button
                title={simulating ? "Arrêter" : "Simuler"}
                variant="ghost"
                icon={Car}
                style={styles.flex}
                disabled={!simulating && (start === null || tooEarly || busy)}
                onPress={simulating ? stopTrip : simulate}
              />
            </View>
          ) : null}
          {simulating ? (
            <Txt variant="small" color={tripError === null ? "muted" : "danger"}>{tripError ?? `Trajet simulé : ${Math.round(progress * 100)} %, position envoyée toutes les 2 s.`}</Txt>
          ) : null}

          <View style={styles.group}>
            <Txt variant="heading">À savoir</Txt>
            {booking.notes ? <Txt style={styles.notes}>{booking.notes}</Txt> : null}
            <InfoLine label="Quand" value={scheduledAt ? formatDateTime(scheduledAt) : "Dès maintenant"} />
            <InfoLine label="Durée" value={`${booking.durationHours} h`} />
            {extras.length > 0 ? <InfoLine label="En plus" value={extras.join(", ")} /> : null}
            {recurrence !== "NONE" ? <InfoLine label="Fréquence" value={RECURRENCE_LABELS[recurrence]} /> : null}
            <InfoLine label={booking.status === "CANCELLED" ? "Montant prévu, non versé" : "Vous recevez"} value={formatEuros(booking.cleanerPayout)} strong />
          </View>

          {review ? (
            <View style={styles.group}>
              <Txt variant="heading">Avis du client</Txt>
              <Rating average={review.rating} />
              {review.comment ? <Txt color="muted">{review.comment}</Txt> : null}
            </View>
          ) : null}

          <View style={styles.group}>
            <Txt variant="heading">Étapes</Txt>
            <Timeline events={booking.timeline} />
          </View>
          {cleanerCanRelease(status) ? <Button title="Me désister" variant="danger" onPress={() => void withdraw()} loading={release.isPending} disabled={busy} /> : null}
        </View>
      </ScrollView>
      <Footer>
        {tooEarly ? <Txt variant="small" color="muted" center>Départ possible 2 h avant, {formatDateTime(new Date(opensAt).toISOString()).toLowerCase()}</Txt> : null}
        {step ? (
          <Button title={step.label} icon={step.icon} onPress={() => void advance()} loading={setStatus.isPending} disabled={tooEarly || busy} />
        ) : (
          <Button title="Retour au radar" variant="soft" onPress={() => router.dismissTo("/radar")} />
        )}
      </Footer>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.xxl },
  map: { height: 260 },
  headline: { padding: space.lg, paddingTop: space.xl, gap: 2 },
  body: { paddingHorizontal: space.lg, gap: space.xl },
  group: { gap: space.md },
  pair: { flexDirection: "row", gap: space.sm },
  notes: { padding: space.md, borderRadius: 14, backgroundColor: c.sunSoft },
}));
