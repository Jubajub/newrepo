import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { ChevronDown, ChevronUp, Crosshair, MapPin, Search, Zap } from "lucide-react-native";
import {
  BOOKING_OPTION_LABELS,
  computePrice,
  createBookingSchema,
  formatEuros,
  isActiveStatus,
  PRICING,
  type BookingOptions,
  type LatLng,
} from "@cleannow/shared";
import { LeafletMap, type LeafletMapHandle, type MapMarker } from "../../../src/components/LeafletMap";
import { PriceSummary } from "../../../src/components/PriceSummary";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { Button, Chip, Field, InlineNotice, SectionTitle } from "../../../src/components/ui";
import { reverseGeocode, useCurrentLocation } from "../../../src/hooks/useCurrentLocation";
import { api, queryKeys } from "../../../src/lib/api";
import { formatDistance, initials } from "../../../src/lib/format";
import { errorMessage } from "../../../src/lib/http";
import { availableHours, buildSlot, DAY_OPTIONS } from "../../../src/lib/schedule";
import { colors, radius, shadow, spacing } from "../../../src/theme";

const DURATIONS = [1, 2, 3, 4, 5, 6];
const OPTION_KEYS = Object.keys(BOOKING_OPTION_LABELS) as (keyof BookingOptions)[];

export default function OrderScreen() {
  const queryClient = useQueryClient();
  const mapRef = useRef<LeafletMapHandle>(null);
  const location = useCurrentLocation();

  const [point, setPoint] = useState<LatLng | null>(null);
  const [address, setAddress] = useState("");
  const [geocoding, setGeocoding] = useState(false);
  const [addressError, setAddressError] = useState<string | null>(null);
  const [duration, setDuration] = useState(2);
  const [mode, setMode] = useState<"now" | "later">("now");
  const [dayOffset, setDayOffset] = useState(0);
  const [hour, setHour] = useState<number | null>(null);
  const [options, setOptions] = useState<BookingOptions>({ ironing: false, windows: false, suppliesProvided: false });
  const [collapsed, setCollapsed] = useState(false);

  // Initialise le point d'intervention sur la position de l'utilisateur.
  useEffect(() => {
    if (point || !location.coords) return;
    const coords = location.coords;
    setPoint(coords);
    void reverseGeocode(coords).then((label) => {
      setAddress((current) => (current.length > 0 ? current : (label ?? "Ma position actuelle")));
    });
  }, [location.coords, point]);

  const nearby = useQuery({
    queryKey: point ? queryKeys.nearby(point.lat, point.lng) : ["nearby", "none"],
    queryFn: () => (point ? api.nearbyCleaners(point.lat, point.lng) : Promise.resolve([])),
    enabled: point !== null,
    refetchInterval: 15_000,
  });

  const bookings = useQuery({ queryKey: queryKeys.bookings, queryFn: api.bookings });
  const activeBooking = bookings.data?.find((b) => isActiveStatus(b.status));

  const hours = useMemo(() => availableHours(dayOffset), [dayOffset]);
  useEffect(() => {
    if (hour === null || !hours.includes(hour)) setHour(hours[0] ?? null);
  }, [hours, hour]);

  const price = computePrice({ durationHours: duration, options, immediate: mode === "now" });

  const createBooking = useMutation({
    mutationFn: api.createBooking,
    onSuccess: async (booking) => {
      queryClient.setQueryData(queryKeys.booking(booking.id), booking);
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      router.push(`/booking/${booking.id}`);
    },
  });

  const selectPoint = async (p: LatLng) => {
    setPoint(p);
    setAddressError(null);
    setAddress("Point sélectionné sur la carte");
    const label = await reverseGeocode(p);
    if (label) setAddress(label);
  };

  const searchAddress = async () => {
    if (address.trim().length < 3) {
      setAddressError("Saisissez une adresse plus précise.");
      return;
    }
    setGeocoding(true);
    setAddressError(null);
    try {
      const [first] = await Location.geocodeAsync(address);
      if (!first) {
        setAddressError("Adresse introuvable. Touchez la carte pour placer le point.");
        return;
      }
      const p = { lat: first.latitude, lng: first.longitude };
      setPoint(p);
      mapRef.current?.flyTo(p, 16);
    } catch {
      setAddressError("Recherche d'adresse indisponible. Touchez la carte pour placer le point.");
    } finally {
      setGeocoding(false);
    }
  };

  const recenter = async () => {
    const coords = await location.refresh();
    void selectPoint(coords);
    mapRef.current?.flyTo(coords, 15);
  };

  const submit = () => {
    if (!point) {
      setAddressError("Choisissez l'adresse d'intervention (tap sur la carte).");
      return;
    }
    const scheduledAt = mode === "later" && hour !== null ? buildSlot(dayOffset, hour).toISOString() : null;
    if (mode === "later" && scheduledAt === null) {
      setAddressError("Aucun créneau disponible ce jour-là : choisissez un autre jour.");
      return;
    }
    const parsed = createBookingSchema.safeParse({
      address: address.trim(),
      lat: point.lat,
      lng: point.lng,
      durationHours: duration,
      scheduledAt,
      options,
    });
    if (!parsed.success) {
      setAddressError(parsed.error.issues[0]?.message ?? "Formulaire invalide.");
      return;
    }
    createBooking.mutate(parsed.data);
  };

  const markers: MapMarker[] = [];
  if (point) markers.push({ id: "destination", lat: point.lat, lng: point.lng, kind: "client", label: "Adresse d'intervention" });
  for (const c of nearby.data ?? []) {
    markers.push({
      id: `cleaner-${c.userId}`,
      lat: c.lat,
      lng: c.lng,
      kind: "cleaner",
      initials: initials(c.fullName),
      label: `${c.fullName.split(" ")[0] ?? c.fullName} · ★ ${c.ratingAvg.toFixed(1)} · ${formatDistance(c.distanceKm)}`,
    });
  }

  const nearbyCount = nearby.data?.length ?? 0;

  return (
    <View style={styles.root}>
      <ScreenHeader
        title="Commander un ménage"
        subtitle={
          nearby.isError
            ? "Prestataires indisponibles (erreur réseau)"
            : nearby.isLoading
              ? "Recherche de prestataires…"
              : `${nearbyCount} prestataire${nearbyCount > 1 ? "s" : ""} en ligne à proximité`
        }
        showSignOut
      />
      <View style={styles.mapWrap}>
        <LeafletMap
          ref={mapRef}
          markers={markers}
          center={point ?? undefined}
          selectable
          onPress={(p) => void selectPoint(p)}
          fitKey={point && nearby.isSuccess ? "initial" : undefined}
        />
        <Pressable style={styles.locateBtn} onPress={() => void recenter()} accessibilityRole="button" accessibilityLabel="Utiliser ma position">
          <Crosshair size={22} color={colors.primaryDark} />
        </Pressable>
        {activeBooking ? (
          <Pressable style={styles.activeBanner} onPress={() => router.push(`/booking/${activeBooking.id}`)}>
            <Zap size={16} color={colors.white} />
            <Text style={styles.activeText}>Réservation en cours — toucher pour suivre</Text>
          </Pressable>
        ) : null}
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.sheetWrap} pointerEvents="box-none">
        <View style={[styles.sheet, collapsed && styles.sheetCollapsed]}>
          <Pressable onPress={() => setCollapsed((c) => !c)} style={styles.handleRow} accessibilityRole="button" accessibilityLabel={collapsed ? "Déplier le panneau" : "Replier le panneau"}>
            <View style={styles.handle} />
            <View style={styles.handleSummary}>
              <Text style={styles.handleTitle}>
                {duration} h · {mode === "now" ? "Immédiat" : "Planifié"} · {formatEuros(price.totalPrice)}
              </Text>
              {collapsed ? <ChevronUp size={20} color={colors.textMuted} /> : <ChevronDown size={20} color={colors.textMuted} />}
            </View>
          </Pressable>

          {collapsed ? (
            <Button title="Confirmer la réservation" size="lg" onPress={submit} loading={createBooking.isPending} />
          ) : (
            <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
              {location.error ? <InlineNotice tone="warning" message={location.error} /> : null}

              <View style={styles.addressRow}>
                <View style={styles.flex}>
                  <Field
                    label="Adresse (ou touchez la carte)"
                    value={address}
                    onChangeText={(v) => {
                      setAddress(v);
                      setAddressError(null);
                    }}
                    placeholder="12 rue de France, Nice"
                    returnKeyType="search"
                    onSubmitEditing={() => void searchAddress()}
                    error={addressError}
                    icon={<MapPin size={18} color={colors.textMuted} />}
                  />
                </View>
                <Pressable onPress={() => void searchAddress()} style={styles.searchBtn} accessibilityRole="button" accessibilityLabel="Rechercher l'adresse">
                  <Search size={20} color={colors.white} />
                </Pressable>
              </View>
              {geocoding ? <Text style={styles.muted}>Recherche de l'adresse…</Text> : null}

              <View>
                <SectionTitle>Durée</SectionTitle>
                <View style={styles.chips}>
                  {DURATIONS.filter((d) => d >= PRICING.minDurationHours && d <= PRICING.maxDurationHours).map((d) => (
                    <Chip key={d} label={`${d} h`} selected={duration === d} onPress={() => setDuration(d)} />
                  ))}
                </View>
              </View>

              <View>
                <SectionTitle>Quand ?</SectionTitle>
                <View style={styles.chips}>
                  <Chip label="Dès que possible" selected={mode === "now"} onPress={() => setMode("now")} />
                  <Chip label="Planifier" selected={mode === "later"} onPress={() => setMode("later")} />
                </View>
                {mode === "later" ? (
                  <View style={styles.scheduleBox}>
                    <View style={styles.chips}>
                      {DAY_OPTIONS.map((d) => (
                        <Chip key={d.offset} label={d.label} selected={dayOffset === d.offset} onPress={() => setDayOffset(d.offset)} />
                      ))}
                    </View>
                    {hours.length === 0 ? (
                      <Text style={styles.muted}>Plus aucun créneau aujourd'hui, choisissez demain.</Text>
                    ) : (
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                        {hours.map((h) => (
                          <Chip key={h} label={`${h} h 00`} selected={hour === h} onPress={() => setHour(h)} />
                        ))}
                      </ScrollView>
                    )}
                  </View>
                ) : null}
              </View>

              <View>
                <SectionTitle>Options</SectionTitle>
                {OPTION_KEYS.map((key) => (
                  <View key={key} style={styles.optionRow}>
                    <Text style={styles.optionLabel}>{BOOKING_OPTION_LABELS[key]}</Text>
                    <Switch
                      value={options[key]}
                      onValueChange={(v) => setOptions((o) => ({ ...o, [key]: v }))}
                      trackColor={{ true: colors.primary, false: colors.border }}
                      thumbColor={colors.white}
                    />
                  </View>
                ))}
              </View>

              <PriceSummary price={price} />
              {createBooking.error ? <InlineNotice tone="danger" message={errorMessage(createBooking.error)} /> : null}
              {nearby.isSuccess && nearbyCount === 0 ? (
                <InlineNotice tone="warning" message="Aucun prestataire en ligne pour l'instant : votre demande restera visible dès qu'un prestataire se connecte." />
              ) : null}
              <Button title="Confirmer la réservation" size="lg" onPress={submit} loading={createBooking.isPending} disabled={!point} />
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  mapWrap: { flex: 1 },
  locateBtn: {
    position: "absolute",
    right: spacing.lg,
    top: spacing.lg,
    backgroundColor: colors.surface,
    padding: 10,
    borderRadius: radius.pill,
    ...shadow,
  },
  activeBanner: {
    position: "absolute",
    left: spacing.lg,
    right: 72,
    top: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.info,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    ...shadow,
  },
  activeText: { color: colors.white, fontWeight: "700", fontSize: 13, flex: 1 },
  sheetWrap: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "68%" },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    ...shadow,
  },
  sheetCollapsed: { paddingBottom: spacing.md },
  handleRow: { paddingTop: spacing.sm, paddingBottom: spacing.md, gap: spacing.sm },
  handle: { alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border },
  handleSummary: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  handleTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  scroll: { flexGrow: 0 },
  scrollContent: { gap: spacing.lg, paddingBottom: spacing.md },
  addressRow: { flexDirection: "row", alignItems: "flex-end", gap: spacing.sm },
  searchBtn: { backgroundColor: colors.primary, padding: 12, borderRadius: radius.md, marginBottom: 1 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  scheduleBox: { marginTop: spacing.md, gap: spacing.md },
  optionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 6 },
  optionLabel: { fontSize: 15, color: colors.text },
  muted: { fontSize: 13, color: colors.textMuted },
});
