import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, Switch, Text, Vibration, View } from "react-native";
import { Power, Radar, Zap } from "lucide-react-native";
import { haversineKm, roundKm, type AvailableBookingDTO } from "@cleannow/shared";
import { RequestCard } from "../../../src/components/RequestCard";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { EmptyState, ErrorState, InlineNotice, LoadingState } from "../../../src/components/ui";
import { getCurrentCoords, useCurrentLocation } from "../../../src/hooks/useCurrentLocation";
import { useSocketEvent } from "../../../src/hooks/useSocket";
import { api, queryKeys } from "../../../src/lib/api";
import { ApiError, errorMessage } from "../../../src/lib/http";
import { useSession } from "../../../src/store/session";
import { notify } from "../../../src/lib/dialogs";
import { colors, radius, shadow, spacing } from "../../../src/theme";

const ACTIVE_STATUSES = ["ACCEPTED", "ON_THE_WAY", "IN_PROGRESS"] as const;

export default function RadarScreen() {
  const queryClient = useQueryClient();
  const user = useSession((s) => s.user);
  const setUser = useSession((s) => s.setUser);
  const location = useCurrentLocation();
  const [online, setOnline] = useState(user?.cleanerProfile?.isAvailable ?? false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);

  const myBookings = useQuery({ queryKey: queryKeys.bookings, queryFn: api.bookings });
  const activeMission = myBookings.data?.find((b) => (ACTIVE_STATUSES as readonly string[]).includes(b.status));

  const requests = useQuery({
    queryKey: queryKeys.availableBookings,
    queryFn: () => api.availableBookings(location.coords),
    enabled: online,
    refetchInterval: online ? 30_000 : false,
  });

  // Recharge la liste avec les bonnes distances dès que la position GPS est connue.
  useEffect(() => {
    if (online && location.coords) void queryClient.invalidateQueries({ queryKey: queryKeys.availableBookings });
  }, [online, location.coords, queryClient]);

  const availability = useMutation({
    mutationFn: async (next: boolean) => {
      const coords = next ? (location.coords ?? (await getCurrentCoords()).coords) : null;
      return api.setAvailability(coords ? { isAvailable: next, lat: coords.lat, lng: coords.lng } : { isAvailable: next });
    },
    onMutate: (next) => setOnline(next),
    onSuccess: (profile) => {
      setOnline(profile.isAvailable);
      if (user) setUser({ ...user, cleanerProfile: profile });
      if (profile.isAvailable) void requests.refetch();
    },
    onError: (err, next) => {
      setOnline(!next);
      notify("Changement de statut impossible", errorMessage(err));
    },
  });

  const updateRequests = (fn: (list: AvailableBookingDTO[]) => AvailableBookingDTO[]) =>
    queryClient.setQueryData<AvailableBookingDTO[]>(queryKeys.availableBookings, (old) => fn(old ?? []));

  useSocketEvent("booking:new_request", (booking) => {
    const coords = location.coords;
    const distanceKm = coords ? roundKm(haversineKm(coords, { lat: booking.lat, lng: booking.lng })) : null;
    updateRequests((list) => [{ ...booking, distanceKm }, ...list.filter((b) => b.id !== booking.id)].sort(
      (a, b) => (a.distanceKm ?? Number.MAX_VALUE) - (b.distanceKm ?? Number.MAX_VALUE),
    ));
    Vibration.vibrate(250);
  });
  useSocketEvent("booking:taken", ({ bookingId }) => updateRequests((list) => list.filter((b) => b.id !== bookingId)));
  useSocketEvent("booking:status_changed", (booking) => {
    if (booking.status !== "PENDING") updateRequests((list) => list.filter((b) => b.id !== booking.id));
    void myBookings.refetch();
  });

  const accept = useMutation({
    mutationFn: (id: string) => api.acceptBooking(id),
    onMutate: (id) => setAcceptingId(id),
    onSuccess: async (booking) => {
      queryClient.setQueryData(queryKeys.booking(booking.id), booking);
      updateRequests((list) => list.filter((b) => b.id !== booking.id));
      await queryClient.invalidateQueries({ queryKey: queryKeys.bookings });
      router.push(`/mission/${booking.id}`);
    },
    onError: (err, id) => {
      if (err instanceof ApiError && err.status === 409) updateRequests((list) => list.filter((b) => b.id !== id));
      notify("Mission non attribuée", errorMessage(err));
    },
    onSettled: () => setAcceptingId(null),
  });

  const list = requests.data ?? [];

  let body;
  if (!online) {
    body = (
      <EmptyState
        icon={<Power size={42} color={colors.textMuted} />}
        title="Vous êtes hors ligne"
        message="Passez en ligne pour recevoir les demandes de ménage autour de vous en temps réel."
      />
    );
  } else if (requests.isLoading) {
    body = <LoadingState message="Recherche de missions autour de vous…" />;
  } else if (requests.isError) {
    body = <ErrorState message={errorMessage(requests.error)} onRetry={() => void requests.refetch()} />;
  } else if (list.length === 0) {
    body = (
      <EmptyState
        icon={<Radar size={42} color={colors.primary} />}
        title="En attente de demandes…"
        message="Les nouvelles missions apparaîtront ici instantanément. Gardez l'application ouverte."
      />
    );
  } else {
    body = (
      <FlatList
        data={list}
        keyExtractor={(b) => b.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={requests.isRefetching} onRefresh={() => void requests.refetch()} tintColor={colors.primary} />}
        renderItem={({ item }) => (
          <RequestCard
            request={item}
            accepting={acceptingId === item.id}
            disabled={acceptingId !== null || activeMission !== undefined}
            onAccept={() => accept.mutate(item.id)}
          />
        )}
      />
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader title={`Bonjour ${user?.fullName.split(" ")[0] ?? ""}`} subtitle="Radar des missions" showSignOut />
      <View style={styles.top}>
        <Pressable
          onPress={() => availability.mutate(!online)}
          disabled={availability.isPending}
          style={[styles.toggle, online ? styles.toggleOn : styles.toggleOff]}
          accessibilityRole="switch"
          accessibilityState={{ checked: online, busy: availability.isPending }}
        >
          <View style={styles.flex}>
            <Text style={[styles.toggleTitle, online && styles.white]}>{online ? "En ligne" : "Hors ligne"}</Text>
            <Text style={[styles.toggleSub, online && styles.whiteMuted]}>
              {availability.isPending ? "Mise à jour…" : online ? "Vous recevez les demandes" : "Touchez pour recevoir des missions"}
            </Text>
          </View>
          <Switch
            value={online}
            onValueChange={(v) => availability.mutate(v)}
            disabled={availability.isPending}
            trackColor={{ true: colors.primaryDark, false: colors.border }}
            thumbColor={colors.white}
            style={styles.switch}
          />
        </Pressable>
        {location.error && online ? <InlineNotice tone="warning" message={location.error} /> : null}
        {activeMission ? (
          <Pressable style={styles.activeBanner} onPress={() => router.push(`/mission/${activeMission.id}`)}>
            <Zap size={16} color={colors.white} />
            <Text style={styles.activeText}>Mission en cours chez {activeMission.client.fullName} — toucher pour reprendre</Text>
          </Pressable>
        ) : null}
      </View>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  top: { padding: spacing.lg, gap: spacing.md },
  toggle: { flexDirection: "row", alignItems: "center", padding: spacing.xl, borderRadius: radius.lg, ...shadow },
  toggleOn: { backgroundColor: colors.primary },
  toggleOff: { backgroundColor: colors.surface },
  toggleTitle: { fontSize: 26, fontWeight: "900", color: colors.text },
  toggleSub: { fontSize: 14, color: colors.textMuted, marginTop: 2 },
  white: { color: colors.white },
  whiteMuted: { color: "rgba(255,255,255,0.85)" },
  switch: { transform: [{ scaleX: 1.4 }, { scaleY: 1.4 }] },
  activeBanner: { flexDirection: "row", alignItems: "center", gap: spacing.sm, backgroundColor: colors.info, padding: spacing.md, borderRadius: radius.md },
  activeText: { color: colors.white, fontWeight: "700", flex: 1 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
});
