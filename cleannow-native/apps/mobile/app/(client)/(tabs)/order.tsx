import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, useWindowDimensions, View } from "react-native";
import {
  BOOKING_OPTION_LABELS,
  computePrice,
  createBookingSchema,
  formatEuros,
  PRICING,
  RECURRENCE_LABELS,
  type BookingOptions,
  type LatLng,
  type Recurrence,
} from "@cleannow/shared";
import { ActiveBanner } from "../../../src/components/booking/ActiveBanner";
import { CleanerPicker } from "../../../src/components/booking/CleanerPicker";
import { PriceLines } from "../../../src/components/booking/PriceLines";
import { MapView, type MapMarker } from "../../../src/components/map/MapView";
import { Button, ChipRow, Field, Footer, Header, IconButton, Screen, Segmented, Toggle, Txt } from "../../../src/components/ui";
import { LocateFixed, MapPin, Search } from "../../../src/components/ui/icons";
import { reportError, useActiveBookings, useCreateBooking, useFavorites, useNearbyCleaners } from "../../../src/hooks/queries";
import { initials, plural } from "../../../src/lib/format";
import { addressOf, findAddress, getCurrentPosition } from "../../../src/lib/location";
import { availableHours, bookableDays, buildSlot } from "../../../src/lib/schedule";
import { showToast } from "../../../src/store/feedback";
import { useOrderDraft } from "../../../src/store/orderDraft";
import { makeStyles, space, useColors } from "../../../src/theme";

const WHEN = [
  { value: false, label: "Maintenant" },
  { value: true, label: "Planifier" },
] as const;
const DURATIONS = [1, 2, 3, 4, 5, 6].map((h) => ({ value: h, label: `${h} h` }));
const FREQUENCIES = (Object.keys(RECURRENCE_LABELS) as Recurrence[]).map((value) => ({ value, label: RECURRENCE_LABELS[value] }));
const OPTIONS: { key: keyof BookingOptions; hint: string }[] = [
  { key: "ironing", hint: `+${PRICING.ironingHourlyCents / 100} €/h` },
  { key: "windows", hint: `+${PRICING.windowsFlatCents / 100} €` },
  { key: "suppliesProvided", hint: `+${PRICING.suppliesFlatCents / 100} €` },
];
const PICKED_ON_MAP = "Point choisi sur la carte";

export default function OrderScreen() {
  const styles = useStyles();
  // Sur les plus petits téléphones, le libellé long serait coupé à côté du prix.
  const narrow = useWindowDimensions().width < 360;
  const colors = useColors();
  const draft = useOrderDraft();
  const { point, address, durationHours, later, dayOffset, recurrence, options, preferred, notes, update } = draft;
  const [locating, setLocating] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);

  const active = useActiveBookings().data?.[0];
  const nearby = useNearbyCleaners(point);
  const favorites = useFavorites();
  const create = useCreateBooking();

  const locate = async () => {
    setLocating(true);
    const { coords, warning } = await getCurrentPosition();
    const label = warning === null ? await addressOf(coords) : null;
    update({ point: coords, address: label ?? (warning === null ? "Ma position actuelle" : "") });
    setAddressError(warning);
    setLocating(false);
  };
  const needsPosition = point === null;
  useEffect(() => {
    if (needsPosition) void locate();
    // Une seule localisation à l'ouverture, puis à la demande.
  }, [needsPosition]);

  const pickOnMap = async (coords: LatLng) => {
    setAddressError(null);
    update({ point: coords, address: PICKED_ON_MAP });
    const label = await addressOf(coords);
    if (label && useOrderDraft.getState().address === PICKED_ON_MAP) update({ address: label });
  };

  const search = async () => {
    setLocating(true);
    try {
      const found = address.trim().length < 3 ? null : await findAddress(address);
      if (found) update({ point: found });
      setAddressError(found ? null : "Adresse introuvable. Touchez la carte pour placer le point.");
    } catch {
      setAddressError("Recherche d'adresse indisponible. Touchez la carte pour placer le point.");
    }
    setLocating(false);
  };

  const days = bookableDays();
  const day = days.some((d) => d.offset === dayOffset) ? dayOffset : (days[0]?.offset ?? 1);
  const hours = availableHours(day);
  const hour = draft.hour !== null && hours.includes(draft.hour) ? draft.hour : (hours[0] ?? 8);
  const frequency = later ? recurrence : "NONE";
  const price = computePrice({ durationHours, options, immediate: !later, recurrence: frequency });

  const submit = () => {
    const parsed = createBookingSchema.safeParse({
      address,
      ...point,
      durationHours,
      scheduledAt: later ? buildSlot(day, hour).toISOString() : null,
      options,
      recurrence: frequency,
      preferredCleanerId: preferred?.id ?? null,
      notes,
    });
    if (!parsed.success) {
      const message = parsed.error.issues[0]?.message ?? "Formulaire invalide.";
      setAddressError(message);
      showToast({ tone: "danger", title: message });
      return;
    }
    create.mutate(parsed.data, {
      onSuccess: (booking) => {
        update({ later: false, recurrence: "NONE", preferred: null, notes: "" });
        router.push(`/booking/${booking.id}`);
      },
      onError: reportError("Commande non envoyée"),
    });
  };

  const markers: MapMarker[] = (nearby.data ?? []).map((c) => ({
    id: c.userId,
    lat: c.lat,
    lng: c.lng,
    kind: c.userId === preferred?.id ? "selected" : "cleaner",
    text: initials(c.fullName),
    label: c.fullName,
  }));
  if (point) markers.push({ id: "home", ...point, kind: "home", label: "Adresse du ménage" });

  const online = nearby.data?.length;
  const subtitle = nearby.isError
    ? "Prestataires indisponibles pour le moment"
    : online === undefined
      ? "Recherche des prestataires proches"
      : online === 0
        ? "Aucun prestataire en ligne près d'ici"
        : `${plural(online, "prestataire")} en ligne près d'ici`;

  return (
    <Screen>
      <Header title="Commander" subtitle={subtitle} />
      {active ? <ActiveBanner booking={active} /> : null}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}>
        <View>
          <MapView
            style={styles.map}
            markers={markers}
            center={point ?? undefined}
            fitKey={point ? `${point.lat},${point.lng},${nearby.isSuccess}` : "vide"}
            onPress={(p) => void pickOnMap(p)}
            onMarkerPress={(id) => {
              const cleaner = nearby.data?.find((c) => c.userId === id);
              if (cleaner) update({ preferred: { id, name: cleaner.fullName } });
            }}
          />
          <View style={styles.locate}>
            <IconButton icon={LocateFixed} label="Utiliser ma position" tone="raised" color="brandText" onPress={() => void locate()} />
          </View>
        </View>

        <View style={styles.form}>
          <Field
            label="Où ?"
            icon={MapPin}
            value={address}
            onChangeText={(text) => {
              setAddressError(null);
              update({ address: text });
            }}
            placeholder="12 rue de France, Nice"
            returnKeyType="search"
            onSubmitEditing={() => void search()}
            error={addressError}
            right={
              locating
                ? <ActivityIndicator color={colors.brandText} style={styles.spinner} />
                : <IconButton icon={Search} label="Rechercher l'adresse" onPress={() => void search()} />
            }
          />

          <View style={styles.group}>
            <Txt variant="heading">Quand ?</Txt>
            <Segmented label="Moment" options={WHEN} value={later} onChange={(value) => update({ later: value })} />
            {later ? (
              <>
                <ChipRow label="Jour" options={days.map((d) => ({ value: d.offset, label: d.label }))} value={day} onChange={(offset) => update({ dayOffset: offset ?? day })} />
                <ChipRow label="Heure" options={hours.map((h) => ({ value: h, label: `${h} h` }))} value={hour} onChange={(value) => update({ hour: value })} />
                <Segmented label="Fréquence" options={FREQUENCIES} value={recurrence} onChange={(value) => update({ recurrence: value })} />
                {recurrence !== "NONE" ? (
                  <Txt variant="small" color="muted">
                    {PRICING.recurringDiscountRate * 100} % de remise à chaque passage. Le suivant est créé automatiquement, vous pouvez l'annuler à tout moment.
                  </Txt>
                ) : null}
              </>
            ) : null}
          </View>

          <View style={styles.group}>
            <Txt variant="heading">Combien de temps ?</Txt>
            <Segmented label="Durée" options={DURATIONS} value={durationHours} onChange={(value) => update({ durationHours: value })} />
          </View>

          <View>
            <Txt variant="heading">En plus</Txt>
            {OPTIONS.map(({ key, hint }) => (
              <Toggle key={key} label={BOOKING_OPTION_LABELS[key]} hint={hint} value={options[key]} onChange={(on) => update({ options: { ...options, [key]: on } })} />
            ))}
          </View>

          <View style={styles.group}>
            <Txt variant="heading">Avec qui ?</Txt>
            <CleanerPicker nearby={nearby.data ?? []} favorites={favorites.data ?? []} immediate={!later} />
          </View>

          <Field
            label="Consignes, visibles seulement une fois la mission acceptée"
            value={notes}
            onChangeText={(text) => update({ notes: text })}
            placeholder="Digicode, étage, animaux…"
            multiline
            maxLength={300}
          />

          <View style={styles.group}>
            <Txt variant="heading">Votre prix</Txt>
            <PriceLines lines={price.lines} />
            <Txt variant="small" color="muted">Paiement simulé : montant réservé à la commande, encaissé à la fin du ménage.</Txt>
          </View>
        </View>
      </ScrollView>

      <Footer style={styles.footer}>
        <View>
          <Txt variant="small" color="muted">Total</Txt>
          <Txt variant="title" tabular>{formatEuros(price.totalPrice)}</Txt>
        </View>
        <Button title={later ? (narrow ? "Réserver" : "Réserver ce créneau") : narrow ? "Commander" : "Commander maintenant"} onPress={submit} loading={create.isPending} style={styles.flex} />
      </Footer>
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  scroll: { paddingBottom: space.xl },
  map: { height: 236 },
  locate: { position: "absolute", right: space.md, bottom: space.md },
  spinner: { width: 44 },
  form: { padding: space.lg, gap: space.xl },
  group: { gap: space.md },
  footer: { flexDirection: "row", alignItems: "center", gap: space.lg },
}));
