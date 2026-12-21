import { router } from "expo-router";
import { RefreshControl, SectionList } from "react-native";
import type { BookingSummaryDTO } from "@cleannow/shared";
import { BookingRow } from "../../../src/components/booking/BookingRow";
import { Empty, Failure, Header, Screen, Skeleton, Txt } from "../../../src/components/ui";
import { CalendarDays } from "../../../src/components/ui/icons";
import { useActiveBookings } from "../../../src/hooks/queries";
import { formatDay, plural } from "../../../src/lib/format";
import { makeStyles, space, useColors } from "../../../src/theme";

function byDay(missions: BookingSummaryDTO[]): { title: string; data: BookingSummaryDTO[] }[] {
  const days = new Map<string, BookingSummaryDTO[]>();
  for (const mission of missions) {
    const day = formatDay(mission.startsAt);
    days.set(day, [...(days.get(day) ?? []), mission]);
  }
  return [...days].map(([title, data]) => ({ title, data }));
}

export default function AgendaScreen() {
  const styles = useStyles();
  const colors = useColors();
  const query = useActiveBookings();
  const missions = query.data ?? [];
  return (
    <Screen>
      <Header title="Agenda" subtitle={missions.length > 0 ? plural(missions.length, "mission à venir", "missions à venir") : undefined} />
      <SectionList
        sections={byDay(missions)}
        keyExtractor={(b) => b.id}
        renderSectionHeader={({ section }) => <Txt variant="heading" style={styles.day}>{section.title}</Txt>}
        renderItem={({ item }) => <BookingRow booking={item} viewer="cleaner" onPress={() => router.push(`/mission/${item.id}`)} />}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.brandText} />}
        ListEmptyComponent={
          query.isError ? (
            <Failure error={query.error} onRetry={() => void query.refetch()} />
          ) : query.isPending ? (
            <Skeleton height={128} />
          ) : (
            <Empty icon={CalendarDays} title="Agenda libre" message="Les missions que vous acceptez apparaissent ici, jour par jour." action={{ label: "Voir les demandes", onPress: () => router.navigate("/radar") }} />
          )
        }
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  list: { padding: space.lg, paddingTop: 0, gap: space.md },
  day: { paddingTop: space.md },
}));
