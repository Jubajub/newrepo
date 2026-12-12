import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Banknote, CircleCheck, Star, Wallet } from "lucide-react-native";
import type { ReactNode } from "react";
import { formatEuros } from "@cleannow/shared";
import { BookingCard } from "../../../src/components/BookingCard";
import { ScreenHeader } from "../../../src/components/ScreenHeader";
import { StarRating } from "../../../src/components/StarRating";
import { Card, EmptyState, ErrorState, LoadingState, SectionTitle } from "../../../src/components/ui";
import { useSocketEvent } from "../../../src/hooks/useSocket";
import { api, queryKeys } from "../../../src/lib/api";
import { formatDateTime } from "../../../src/lib/format";
import { errorMessage } from "../../../src/lib/http";
import { colors, radius, spacing } from "../../../src/theme";

function StatTile({ icon, label, value, highlight = false }: { icon: ReactNode; label: string; value: string; highlight?: boolean }) {
  return (
    <View style={[styles.tile, highlight && styles.tileHighlight]}>
      {icon}
      <Text style={[styles.tileValue, highlight && styles.white]}>{value}</Text>
      <Text style={[styles.tileLabel, highlight && styles.whiteMuted]}>{label}</Text>
    </View>
  );
}

export default function EarningsScreen() {
  const stats = useQuery({ queryKey: queryKeys.cleanerStats, queryFn: api.cleanerStats });
  useSocketEvent("booking:status_changed", (b) => {
    if (b.status === "COMPLETED") void stats.refetch();
  });

  let content: ReactNode;
  if (stats.isLoading) content = <LoadingState message="Calcul de vos revenus…" />;
  else if (stats.isError || !stats.data) content = <ErrorState message={stats.error ? errorMessage(stats.error) : "Statistiques indisponibles."} onRetry={() => void stats.refetch()} />;
  else {
    const s = stats.data;
    content = (
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={stats.isRefetching} onRefresh={() => void stats.refetch()} tintColor={colors.primary} />}
      >
        <View style={styles.grid}>
          <StatTile highlight icon={<Wallet size={22} color={colors.white} />} label="Gains du jour" value={formatEuros(s.todayEarnings)} />
          <StatTile icon={<Banknote size={22} color={colors.primary} />} label="Gains totaux" value={formatEuros(s.totalEarnings)} />
          <StatTile icon={<Star size={22} color={colors.accent} />} label="Note moyenne" value={s.ratingAvg > 0 ? `${s.ratingAvg.toFixed(1)} / 5` : "—"} />
          <StatTile icon={<CircleCheck size={22} color={colors.info} />} label="Missions terminées" value={String(s.completedJobsCount)} />
        </View>

        <SectionTitle>Derniers avis</SectionTitle>
        {s.recentReviews.length === 0 ? (
          <Text style={styles.muted}>Pas encore d'avis. Terminez des missions pour recevoir des notes.</Text>
        ) : (
          s.recentReviews.map((r) => (
            <Card key={r.id} style={styles.review}>
              <View style={styles.reviewHeader}>
                <StarRating value={r.rating} size={16} />
                <Text style={styles.muted}>{formatDateTime(r.createdAt)}</Text>
              </View>
              {r.comment ? <Text style={styles.reviewText}>« {r.comment} »</Text> : null}
              <Text style={styles.muted}>— {r.authorName}</Text>
            </Card>
          ))
        )}

        <SectionTitle>Historique des missions</SectionTitle>
        {s.history.length === 0 ? (
          <EmptyState title="Aucune mission terminée" message="Passez en ligne depuis le Radar pour recevoir vos premières missions." />
        ) : (
          s.history.map((b) => <BookingCard key={b.id} booking={b} perspective="cleaner" onPress={() => router.push(`/mission/${b.id}`)} />)
        )}
      </ScrollView>
    );
  }

  return (
    <View style={styles.root}>
      <ScreenHeader title="Revenus" subtitle="Vos gains et votre réputation" showSignOut />
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.md },
  tile: { flexBasis: "47%", flexGrow: 1, backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.lg, gap: 6 },
  tileHighlight: { backgroundColor: colors.primary },
  tileValue: { fontSize: 22, fontWeight: "800", color: colors.text },
  tileLabel: { fontSize: 13, color: colors.textMuted, fontWeight: "600" },
  white: { color: colors.white },
  whiteMuted: { color: "rgba(255,255,255,0.85)" },
  muted: { color: colors.textMuted, fontSize: 13 },
  review: { gap: 6 },
  reviewHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  reviewText: { color: colors.text, fontSize: 14, fontStyle: "italic" },
});
