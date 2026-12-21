import { router } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";
import type { BookingSummaryDTO } from "@cleannow/shared";
import { BookingRow } from "../../../src/components/booking/BookingRow";
import { Empty, Failure, Header, Screen, Segmented, Skeleton } from "../../../src/components/ui";
import { CalendarDays, Clock } from "../../../src/components/ui/icons";
import { useActiveBookings, usePastBookings } from "../../../src/hooks/queries";
import { useOrderDraft } from "../../../src/store/orderDraft";
import { makeStyles, space, useColors } from "../../../src/theme";

const SCOPES = [
  { value: "active", label: "En cours" },
  { value: "past", label: "Passées" },
] as const;

/** Reprend adresse, durée, options et prestataire d'une réservation passée. */
function repeat(b: BookingSummaryDTO): void {
  useOrderDraft.getState().update({
    point: { lat: b.lat, lng: b.lng },
    address: b.address,
    durationHours: b.durationHours,
    options: b.options,
    later: true,
    recurrence: "NONE",
    preferred: b.cleanerId && b.cleanerName ? { id: b.cleanerId, name: b.cleanerName } : null,
  });
  router.navigate("/order");
}

export default function BookingsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const [scope, setScope] = useState<"active" | "past">("active");
  const active = useActiveBookings();
  const past = usePastBookings(scope === "past");
  const query = scope === "active" ? active : past;
  const items = scope === "active" ? active.data : past.data?.pages.flatMap((page) => page.items);

  return (
    <Screen>
      <Header title="Réservations" />
      <View style={styles.scope}>
        <Segmented label="Réservations à afficher" options={SCOPES} value={scope} onChange={setScope} />
      </View>
      <FlatList
        data={items ?? []}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => (
          <BookingRow booking={item} viewer="client" onPress={() => router.push(`/booking/${item.id}`)} onRepeat={scope === "past" ? () => repeat(item) : undefined} />
        )}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.brandText} />}
        onEndReached={() => {
          if (scope === "past" && past.hasNextPage && !past.isFetchingNextPage) void past.fetchNextPage();
        }}
        ListFooterComponent={past.isFetchingNextPage ? <ActivityIndicator color={colors.brandText} /> : undefined}
        ListEmptyComponent={
          query.isError ? (
            <Failure error={query.error} onRetry={() => void query.refetch()} />
          ) : items === undefined ? (
            <Skeleton height={128} />
          ) : scope === "active" ? (
            <Empty icon={CalendarDays} title="Rien de prévu" message="Vos ménages à venir apparaîtront ici." action={{ label: "Commander un ménage", onPress: () => router.navigate("/order") }} />
          ) : (
            <Empty icon={Clock} title="Pas encore d'historique" message="Retrouvez ici vos ménages terminés pour les refaire en un geste." />
          )
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  scope: { paddingHorizontal: space.lg, paddingBottom: space.md },
  list: { padding: space.lg, paddingTop: space.xs, gap: space.md },
}));
