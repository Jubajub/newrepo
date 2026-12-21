import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import {
  clientCanCancel,
  computePrice,
  describeOptions,
  dispatchRadiusKm,
  estimateEtaMinutes,
  exclusiveUntil,
  formatEuros,
  haversineKm,
  isAssignedStatus,
  PAYMENT_STATUS_LABELS,
  RECURRENCE_LABELS,
  type BookingDTO,
  type LatLng,
} from "@cleannow/shared";
import { PersonCard } from "../../../src/components/booking/PersonCard";
import { InfoLine, PriceLines } from "../../../src/components/booking/PriceLines";
import { ReviewSheet } from "../../../src/components/booking/ReviewSheet";
import { Timeline } from "../../../src/components/booking/Timeline";
import { MapView, type MapMarker } from "../../../src/components/map/MapView";
import { Button, Failure, Header, Rating, Screen, Skeleton, Txt } from "../../../src/components/ui";
import { useActiveBookings, useBooking, useSetStatus } from "../../../src/hooks/queries";
import { useNow } from "../../../src/hooks/useNow";
import { useBookingRoom } from "../../../src/hooks/useRealtime";
import { firstName, formatDateTime, formatDay, formatDistance, formatTime, initials } from "../../../src/lib/format";
import { confirmAction } from "../../../src/store/feedback";
import { useLive } from "../../../src/store/live";
import { makeStyles, space } from "../../../src/theme";

interface Situation {
  title: string;
  detail: string;
  /** Rayon de recherche en cours, dessiné sur la carte. */
  radiusKm: number | null;
}

function searching(b: BookingDTO, now: number): Situation {
  const dispatchedAt = new Date(b.dispatchedAt).getTime();
  const reserved = exclusiveUntil({ preferredCleanerId: b.preferredCleanerId, dispatchedAt, immediate: b.scheduledAt === null });
  if (reserved !== null && now < reserved) {
    return {
      title: "En attente du prestataire choisi",
      detail: `Sans réponse à ${formatTime(reserved)}, votre demande sera proposée aux autres.`,
      radiusKm: null,
    };
  }
  const radiusKm = dispatchRadiusKm(now - (reserved ?? dispatchedAt));
  return { title: "Recherche d'un prestataire", detail: `Demande envoyée dans un rayon de ${radiusKm} km.`, radiusKm };
}

function situation(b: BookingDTO, position: LatLng | null, now: number): Situation {
  const name = b.cleaner ? firstName(b.cleaner.fullName) : "Votre prestataire";
  const distance = position ? haversineKm(position, b) : null;
  const text = (title: string, detail: string): Situation => ({ title, detail, radiusKm: null });
  switch (b.status) {
    case "PENDING":
      return searching(b, now);
    case "ACCEPTED":
      return b.scheduledAt
        ? text(`${name} viendra ${formatDay(b.startsAt).toLowerCase()}`, `Rendez-vous à ${formatTime(b.startsAt)} pour ${b.durationHours} h.`)
        : text(`${name} se prépare`, "Vous serez prévenu dès son départ.");
    case "ON_THE_WAY":
      return distance === null
        ? text(`${name} est en route`, "Position en attente.")
        : text(`Arrivée dans ${estimateEtaMinutes(distance)} min`, `${name} est à ${formatDistance(distance)}.`);
    case "IN_PROGRESS":
      return text("Ménage en cours", `${name} s'occupe de tout.`);
    case "COMPLETED":
      return text("Ménage terminé", `Merci d'avoir fait appel à ${name}.`);
    case "CANCELLED":
      return b.timeline.at(-1)?.type === "EXPIRED"
        ? text("Aucun prestataire disponible", "Votre demande a expiré, vous n'êtes pas débité.")
        : text("Réservation annulée", "Vous n'êtes pas débité.");
  }
}

/** Seule partie de l'écran redessinée à chaque position GPS reçue. */
function LiveTracking({ booking: b }: { booking: BookingDTO }) {
  const styles = useStyles();
  const live = useLive((s) => s.positions[b.id]);
  const now = useNow(b.status === "PENDING");
  const { cleaner } = b;
  const start = cleaner?.currentLat != null && cleaner.currentLng != null ? { lat: cleaner.currentLat, lng: cleaner.currentLng } : null;
  const position = live ?? start;
  const { title, detail, radiusKm } = situation(b, position, now);

  const home = { lat: b.lat, lng: b.lng };
  const following = start !== null && isAssignedStatus(b.status);
  const markers: MapMarker[] = [{ id: "home", ...home, kind: "home", label: b.address }];
  if (following && cleaner) markers.push({ id: "cleaner", ...start, kind: "live", text: initials(cleaner.fullName), label: cleaner.fullName });

  return (
    <>
      <MapView
        style={styles.map}
        markers={markers}
        live={following && live ? { id: "cleaner", point: { lat: live.lat, lng: live.lng } } : undefined}
        route={following && b.status === "ON_THE_WAY" ? [start, home] : null}
        circle={radiusKm !== null ? { center: home, radiusKm } : null}
        fitKey={`${b.status}-${radiusKm ?? "suivi"}-${following}`}
      />
      <View style={styles.headline} accessibilityLiveRegion="polite">
        <Txt variant="title">{title}</Txt>
        <Txt color="muted">{detail}</Txt>
      </View>
    </>
  );
}

export default function BookingScreen() {
  const styles = useStyles();
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const query = useBooking(id);
  const unread = useActiveBookings().data?.find((b) => b.id === id)?.unreadMessages ?? 0;
  const setStatus = useSetStatus(id);
  const [reviewClosed, setReviewClosed] = useState(false);
  const booking = query.data;
  useBookingRoom(id, booking?.status);

  if (!booking) {
    return (
      <Screen>
        <Header title="Réservation" backTo="/bookings" />
        <View style={styles.body}>
          {query.isError ? <Failure error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton rows={4} height={130} />}
        </View>
      </Screen>
    );
  }

  const { cleaner, status, payment, review, options, recurrence, scheduledAt } = booking;
  const extras = describeOptions(options);
  const price = computePrice({ durationHours: booking.durationHours, options, immediate: scheduledAt === null, recurrence });
  const toReview = status === "COMPLETED" && review === null && cleaner !== null;

  const cancel = async () => {
    const ok = await confirmAction({
      title: "Annuler la réservation ?",
      message: "Le montant réservé sur votre carte sera libéré immédiatement.",
      confirmLabel: "Oui, annuler",
      cancelLabel: "Garder ma réservation",
      destructive: true,
    });
    if (ok) setStatus.mutate("CANCELLED");
  };

  return (
    <Screen>
      <Header title="Votre ménage" subtitle={booking.address} backTo="/bookings" />
      <ScrollView contentContainerStyle={styles.scroll}>
        <LiveTracking booking={booking} />
        <View style={styles.body}>
          {cleaner ? (
            <PersonCard person={cleaner} bookingId={id} reachable={isAssignedStatus(status)} unread={unread} onPress={() => router.push(`/cleaner/${cleaner.id}`)} />
          ) : null}
          {review ? (
            <View style={styles.review}>
              <Txt variant="strong">Votre avis</Txt>
              <Rating average={review.rating} />
              {review.comment ? <Txt color="muted" style={styles.comment}>{review.comment}</Txt> : null}
            </View>
          ) : null}
          {toReview && reviewClosed ? <Button title={`Noter ${firstName(cleaner.fullName)}`} variant="sun" onPress={() => setReviewClosed(false)} /> : null}

          <View style={styles.group}>
            <Txt variant="heading">Étapes</Txt>
            <Timeline events={booking.timeline} />
          </View>

          <View style={styles.group}>
            <Txt variant="heading">Détails</Txt>
            <InfoLine label="Quand" value={scheduledAt ? formatDateTime(scheduledAt) : "Dès que possible"} />
            {recurrence !== "NONE" ? <InfoLine label="Fréquence" value={RECURRENCE_LABELS[recurrence]} /> : null}
            {extras.length > 0 ? <InfoLine label="En plus" value={extras.join(", ")} /> : null}
            {booking.notes ? <InfoLine label="Consignes" value={booking.notes} /> : null}
          </View>

          <View style={styles.group}>
            <Txt variant="heading">Paiement</Txt>
            <PriceLines lines={price.lines} total={{ label: payment ? `Total ${PAYMENT_STATUS_LABELS[payment.status].toLowerCase()}` : "Total", amount: booking.totalPrice }} />
            <Txt variant="small" color="muted">{payment?.status === "REFUNDED" ? `${formatEuros(payment.amount)} libérés, rien n'est débité.` : "Paiement simulé, aucune carte n'est débitée."}</Txt>
          </View>

          {clientCanCancel(status) ? <Button title="Annuler la réservation" variant="danger" onPress={() => void cancel()} loading={setStatus.isPending} /> : null}
        </View>
      </ScrollView>
      {toReview && !reviewClosed ? <ReviewSheet bookingId={id} cleanerName={firstName(cleaner.fullName)} onClose={() => setReviewClosed(true)} /> : null}
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  scroll: { paddingBottom: space.xxl },
  map: { height: 280 },
  headline: { padding: space.lg, paddingTop: space.xl, gap: 2 },
  body: { paddingHorizontal: space.lg, gap: space.xl },
  group: { gap: space.md },
  review: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm },
  comment: { width: "100%" },
}));
