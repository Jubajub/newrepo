import { router } from "expo-router";
import { FlatList, RefreshControl, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatEuros, SERVICE_RADIUS_CHOICES_KM, type AvailableBookingDTO } from "@cleannow/shared";
import { RequestCard } from "../../../src/components/booking/RequestCard";
import { MapView, type MapMarker } from "../../../src/components/map/MapView";
import { ConnectionBar, Empty, Failure, Screen, Segmented, Skeleton, Txt } from "../../../src/components/ui";
import { Radar } from "../../../src/components/ui/icons";
import { useAvailability, useRadar, useStats } from "../../../src/hooks/queries";
import { formatDateTime, plural } from "../../../src/lib/format";
import { getCurrentPosition } from "../../../src/lib/location";
import { showToast } from "../../../src/store/feedback";
import { useSession } from "../../../src/store/session";
import { makeStyles, space, useColors } from "../../../src/theme";

const RADII = SERVICE_RADIUS_CHOICES_KM.map((km) => ({ value: km as number, label: `${km} km` }));

function openMission(request: AvailableBookingDTO): void {
  if (request.scheduledAt === null) router.push(`/mission/${request.id}`);
  else showToast({ tone: "success", title: "Ajoutée à votre agenda", message: formatDateTime(request.scheduledAt), action: { label: "Voir", onPress: () => router.navigate("/agenda") } });
}

export default function RadarScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { top } = useSafeAreaInsets();
  const profile = useSession((s) => s.user?.cleanerProfile);
  const online = profile?.isAvailable ?? false;
  const radiusKm = profile?.serviceRadiusKm ?? 15;
  const availability = useAvailability();
  const radar = useRadar(online);
  const today = useStats().data?.todayEarnings ?? 0;
  const requests = online ? (radar.data ?? []) : [];

  /** Met à jour la position en même temps : les demandes proposées dépendent de l'endroit où l'on se trouve. */
  const goOnline = async (isAvailable: boolean) => {
    const position = isAvailable ? await getCurrentPosition() : null;
    if (position?.warning) showToast({ tone: "sun", title: "Position approximative", message: position.warning });
    availability.mutate({ isAvailable, ...position?.coords });
  };

  const here = profile?.currentLat != null && profile.currentLng != null ? { lat: profile.currentLat, lng: profile.currentLng } : null;
  const markers: MapMarker[] = requests.map((r) => ({ id: r.id, lat: r.lat, lng: r.lng, kind: "request", text: `${Math.round(r.cleanerPayout)} €`, label: r.address }));
  if (here) markers.push({ id: "me", ...here, kind: "me", label: "Vous" });

  return (
    <Screen>
      <View style={[styles.hero, { paddingTop: top + space.md }]}>
        <View style={styles.line}>
          <View style={styles.flex}>
            <Txt variant="title" color="brandInk" accessibilityRole="header">{online ? "Vous êtes en ligne" : "Vous êtes hors ligne"}</Txt>
            <Txt color="brandInk" tabular>{formatEuros(today)} gagnés aujourd'hui</Txt>
          </View>
          <Switch
            value={online}
            disabled={availability.isPending}
            onValueChange={(value) => void goOnline(value)}
            accessibilityLabel="Recevoir des demandes"
            trackColor={{ false: "rgba(255,255,255,0.3)", true: colors.sun }}
            thumbColor="#FFFFFF"
            {...{ activeThumbColor: "#FFFFFF" }}
            style={styles.switch}
          />
        </View>
        {online ? (
          <Segmented label="Rayon d'intervention" options={RADII} value={radiusKm} onChange={(serviceRadiusKm) => availability.mutate({ isAvailable: true, serviceRadiusKm })} onBrand />
        ) : null}
      </View>
      <ConnectionBar />
      <FlatList
        data={requests}
        keyExtractor={(r) => r.id}
        renderItem={({ item }) => <RequestCard request={item} onAccepted={openMission} />}
        contentContainerStyle={styles.list}
        refreshControl={online ? <RefreshControl refreshing={availability.isPending} onRefresh={() => void goOnline(true)} tintColor={colors.brandText} /> : undefined}
        ListHeaderComponent={
          online ? (
            <View style={styles.header}>
              <MapView
                style={styles.map}
                markers={markers}
                circle={here && requests.length === 0 ? { center: here, radiusKm } : null}
                fitKey={requests.length === 0 ? `${radiusKm}-${here?.lat ?? 0}` : requests.map((r) => r.id).join()}
              />
              {requests.length > 0 ? <Txt variant="heading">{plural(requests.length, "demande")} près de vous</Txt> : null}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !online ? (
            <Empty icon={Radar} title="Prêt à travailler ?" message="Passez en ligne pour recevoir les demandes proches de vous." action={{ label: "Passer en ligne", onPress: () => void goOnline(true) }} />
          ) : radar.isError ? (
            <Failure error={radar.error} onRetry={() => void radar.refetch()} />
          ) : radar.isPending ? (
            <Skeleton rows={2} height={210} />
          ) : (
            <Empty icon={Radar} title="En attente de demandes" message={`Les nouvelles demandes à moins de ${radiusKm} km s'affichent ici immédiatement.`} />
          )
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  hero: { gap: space.md, paddingHorizontal: space.lg, paddingBottom: space.lg, backgroundColor: c.brand },
  line: { flexDirection: "row", alignItems: "center", gap: space.md },
  switch: { transform: [{ scale: 1.25 }], marginRight: space.sm },
  list: { padding: space.lg, gap: space.md },
  header: { gap: space.lg, marginTop: -space.lg, marginHorizontal: -space.lg, paddingHorizontal: space.lg, paddingBottom: space.xs },
  map: { height: 190, marginHorizontal: -space.lg },
}));
