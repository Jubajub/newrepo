import { View } from "react-native";
import { BOOKING_EVENT_LABELS, type BookingEventDTO } from "@cleannow/shared";
import { formatDay, formatTime } from "../../lib/format";
import { makeStyles, space } from "../../theme";
import { Txt } from "../ui";

const HALTS = new Set(["RELEASED", "CANCELLED", "EXPIRED"]);

/** Ce qui s'est réellement passé, heure par heure. */
export function Timeline({ events }: { events: BookingEventDTO[] }) {
  const styles = useStyles();
  return (
    <View>
      {events.map((event, i) => {
        const last = i === events.length - 1;
        const newDay = i === 0 || formatDay(events[i - 1]?.at ?? event.at) !== formatDay(event.at);
        return (
          <View key={event.id} style={styles.step}>
            <View style={styles.rail}>
              <View style={[styles.dot, last && styles.dotLast, HALTS.has(event.type) && styles.dotHalt]} />
              {last ? null : <View style={styles.thread} />}
            </View>
            <View style={[styles.text, last && styles.textLast]}>
              <Txt variant={last ? "strong" : "body"} style={styles.flex}>{BOOKING_EVENT_LABELS[event.type]}</Txt>
              <Txt variant="small" color="muted" tabular>{newDay ? `${formatDay(event.at, true)}, ` : ""}{formatTime(event.at)}</Txt>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  step: { flexDirection: "row", gap: space.md },
  rail: { width: 14, alignItems: "center", paddingTop: 6 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: c.brandText },
  dotLast: { width: 14, height: 14, borderRadius: 7, marginTop: -2 },
  dotHalt: { backgroundColor: c.danger },
  thread: { flex: 1, width: 2, marginTop: 4, marginBottom: -2, backgroundColor: c.line },
  text: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: space.sm, paddingBottom: space.lg },
  textLast: { paddingBottom: 0 },
}));
