import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";
import { ClipboardList } from "lucide-react-native";
import { isActiveStatus, type BookingDTO } from "@cleannow/shared";
import { BookingCard } from "../../../src/components/BookingCard";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { Button, EmptyState, ErrorState, LoadingState } from "../../../src/components/ui";
import { useSocketEvent } from "../../../src/hooks/useSocket";
import { api, queryKeys } from "../../../src/lib/api";
import { errorMessage } from "../../../src/lib/http";
import { colors, spacing } from "../../../src/theme";

export default function HistoryScreen() {
  const bookings = useQuery({ queryKey: queryKeys.bookings, queryFn: api.bookings });

  // Mise à jour en direct de la liste quand une réservation change de statut.
  const refreshOnEvent = () => void bookings.refetch();
  useSocketEvent("booking:accepted", refreshOnEvent);
  useSocketEvent("booking:status_changed", refreshOnEvent);

  const data: BookingDTO[] = bookings.data ?? [];
  const active = data.filter((b) => isActiveStatus(b.status));
  const past = data.filter((b) => !isActiveStatus(b.status));
  const rows: ({ kind: "header"; title: string } | { kind: "booking"; booking: BookingDTO })[] = [
    ...(active.length > 0 ? [{ kind: "header" as const, title: "En cours" }] : []),
    ...active.map((booking) => ({ kind: "booking" as const, booking })),
    ...(past.length > 0 ? [{ kind: "header" as const, title: "Passées" }] : []),
    ...past.map((booking) => ({ kind: "booking" as const, booking })),
  ];

  let content;
  if (bookings.isLoading) content = <LoadingState message="Chargement de vos réservations…" />;
  else if (bookings.isError) content = <ErrorState message={errorMessage(bookings.error)} onRetry={() => void bookings.refetch()} />;
  else if (data.length === 0)
    content = (
      <EmptyState
        icon={<ClipboardList size={42} color={colors.textMuted} />}
        title="Aucune réservation pour le moment"
        message="Commandez votre premier ménage en quelques secondes."
        action={<Button title="Commander" onPress={() => router.navigate("/order")} />}
      />
    );
  else
    content = (
      <FlatList
        data={rows}
        keyExtractor={(row, index) => (row.kind === "header" ? `h-${row.title}` : row.booking.id) + index}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={bookings.isRefetching} onRefresh={() => void bookings.refetch()} tintColor={colors.primary} />}
        renderItem={({ item }) =>
          item.kind === "header" ? (
            <Text style={styles.section}>{item.title}</Text>
          ) : (
            <BookingCard booking={item.booking} perspective="client" onPress={() => router.push(`/booking/${item.booking.id}`)} />
          )
        }
      />
    );

  return (
    <View style={styles.root}>
      <ScreenHeader title="Historique" subtitle={`${data.length} réservation${data.length > 1 ? "s" : ""}`} showSignOut />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  list: { padding: spacing.lg, gap: spacing.md },
  section: { fontSize: 13, fontWeight: "800", color: colors.textMuted, textTransform: "uppercase", marginTop: spacing.sm },
});
