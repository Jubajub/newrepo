import { router } from "expo-router";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";
import { formatEuros } from "@cleannow/shared";
import { BookingRow } from "../../../src/components/booking/BookingRow";
import { InfoLine } from "../../../src/components/booking/PriceLines";
import { Reviews } from "../../../src/components/booking/Reviews";
import { WeekChart } from "../../../src/components/booking/WeekChart";
import { Failure, Header, Screen, Skeleton, Txt } from "../../../src/components/ui";
import { usePastBookings, useStats } from "../../../src/hooks/queries";
import { formatRating, plural } from "../../../src/lib/format";
import { makeStyles, space, useColors } from "../../../src/theme";

export default function EarningsScreen() {
  const styles = useStyles();
  const colors = useColors();
  const query = useStats();
  const past = usePastBookings();
  const stats = query.data;

  return (
    <Screen>
      <Header title="Revenus" />
      <FlatList
        data={stats ? (past.data?.pages.flatMap((page) => page.items) ?? []) : []}
        keyExtractor={(b) => b.id}
        renderItem={({ item }) => <BookingRow booking={item} viewer="cleaner" onPress={() => router.push(`/mission/${item.id}`)} />}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void Promise.all([query.refetch(), past.refetch()])} tintColor={colors.brandText} />
        }
        onEndReached={() => {
          if (past.hasNextPage && !past.isFetchingNextPage) void past.fetchNextPage();
        }}
        ListFooterComponent={past.isFetchingNextPage ? <ActivityIndicator color={colors.brandText} /> : undefined}
        ListHeaderComponent={
          stats ? (
            <View style={styles.header}>
              <WeekChart week={stats.week} />
              <View style={styles.figures}>
                <InfoLine label="Déjà réservé, à venir" value={formatEuros(stats.upcomingEarnings)} />
                <InfoLine label={`Total, ${plural(stats.completedJobsCount, "ménage terminé", "ménages terminés")}`} value={formatEuros(stats.totalEarnings)} />
                <InfoLine label="Note moyenne" value={stats.ratingCount > 0 ? `${formatRating(stats.ratingAvg)} sur 5, ${stats.ratingCount} avis` : "Pas encore d'avis"} />
              </View>
              <View>
                <Txt variant="heading">Derniers avis</Txt>
                <Reviews reviews={stats.recentReviews.slice(0, 3)} />
              </View>
              <Txt variant="heading">Missions passées</Txt>
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          query.isError ? (
            <Failure error={query.error} onRetry={() => void query.refetch()} />
          ) : !stats || past.isPending ? (
            <Skeleton rows={3} height={150} />
          ) : (
            <Txt color="muted">Votre première mission terminée s'affichera ici.</Txt>
          )
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  list: { padding: space.lg, gap: space.md },
  header: { gap: space.xl },
  figures: { gap: space.md },
}));
