import { useState } from "react";
import { Pressable, View } from "react-native";
import { formatEuros, type DailyEarningDTO } from "@cleannow/shared";
import { formatDay, plural } from "../../lib/format";
import { makeStyles, space } from "../../theme";
import { Txt } from "../ui";

const PLOT_HEIGHT = 132;
const WEEKDAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });

/** Date locale : `new Date("AAAA-MM-JJ")` serait lue en UTC et pourrait tomber la veille. */
function localDate(iso: string): Date {
  const [year = 0, month = 1, day = 1] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

/** Gains des 7 derniers jours. Toucher un jour affiche son détail. */
export function WeekChart({ week }: { week: DailyEarningDTO[] }) {
  const styles = useStyles();
  const [picked, setPicked] = useState<string | null>(null);
  const selected = week.find((d) => d.date === picked) ?? week.at(-1);
  const max = Math.max(...week.map((d) => d.amount), 1);
  const total = week.reduce((sum, d) => sum + d.amount, 0);
  if (!selected) return null;
  return (
    <View style={styles.root}>
      <View style={styles.caption}>
        <View>
          <Txt variant="small" color="muted">{formatDay(localDate(selected.date))}</Txt>
          <Txt variant="display" tabular>{formatEuros(selected.amount)}</Txt>
          <Txt variant="small" color="muted">{selected.missions > 0 ? plural(selected.missions, "mission") : "Aucune mission"}</Txt>
        </View>
        <View style={styles.total}>
          <Txt variant="small" color="muted">7 derniers jours</Txt>
          <Txt variant="heading" tabular>{formatEuros(total)}</Txt>
        </View>
      </View>
      <View style={styles.plot}>
        {week.map((d) => {
          const date = localDate(d.date);
          const on = d.date === selected.date;
          return (
            <Pressable
              key={d.date}
              onPress={() => setPicked(d.date)}
              onHoverIn={() => setPicked(d.date)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatDay(date)} : ${formatEuros(d.amount)}, ${plural(d.missions, "mission")}`}
              style={styles.day}
            >
              <View style={styles.column}>
                {d.amount > 0 ? <View style={[styles.bar, on && styles.barOn, { height: Math.max(4, (d.amount / max) * PLOT_HEIGHT) }]} /> : null}
              </View>
              <Txt variant="caption" color={on ? "ink" : "muted"}>{WEEKDAY.format(date).replace(".", "")}</Txt>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  root: { gap: space.lg },
  caption: { flexDirection: "row", justifyContent: "space-between" },
  total: { alignItems: "flex-end" },
  plot: { flexDirection: "row" },
  day: { flex: 1, alignItems: "center", gap: 6 },
  column: { height: PLOT_HEIGHT, width: "100%", alignItems: "center", justifyContent: "flex-end", borderBottomWidth: 1, borderBottomColor: c.line },
  bar: { width: 24, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: c.brandText, opacity: 0.6 },
  barOn: { opacity: 1 },
}));
