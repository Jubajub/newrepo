import { memo } from "react";
import { View } from "react-native";
import { describeOptions, estimateEtaMinutes, formatEuros, RECURRENCE_LABELS, type AvailableBookingDTO } from "@cleannow/shared";
import { useAcceptRequest, useDeclineRequest } from "../../hooks/queries";
import { useNow } from "../../hooks/useNow";
import { firstName, formatDateTime, formatDistance } from "../../lib/format";
import { makeStyles, radius, space } from "../../theme";
import { Button, Tag, Txt } from "../ui";
import { Repeat, Zap } from "../ui/icons";

function countdown(ms: number): string {
  const seconds = Math.ceil(ms / 1_000);
  return seconds < 60 ? `${seconds} s` : `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, "0")}`;
}

/** Le client a choisi ce prestataire : compte à rebours avant l'ouverture de la demande aux autres. */
function Exclusivity({ until, clientName }: { until: string; clientName: string }) {
  const styles = useStyles();
  const left = new Date(until).getTime() - useNow(true);
  if (left <= 0) return null;
  return (
    <View style={styles.exclusive}>
      <Txt variant="smallStrong" color="sunInk" style={styles.flex}>{firstName(clientName)} vous a choisi</Txt>
      <Txt variant="smallStrong" color="sunInk" tabular>encore {countdown(left)}</Txt>
    </View>
  );
}

interface RequestCardProps {
  request: AvailableBookingDTO;
  onAccepted: (request: AvailableBookingDTO) => void;
}

export const RequestCard = memo(function RequestCard({ request: r, onAccepted }: RequestCardProps) {
  const styles = useStyles();
  const accept = useAcceptRequest();
  const decline = useDeclineRequest();
  const extras = describeOptions(r.options);
  return (
    <View style={styles.card}>
      {r.exclusiveUntil !== null ? <Exclusivity until={r.exclusiveUntil} clientName={r.clientFirstName} /> : null}
      <View style={styles.body}>
        <View style={styles.line}>
          <Txt variant="display" tabular>{formatEuros(r.cleanerPayout)}</Txt>
          <View style={styles.away}>
            <Txt variant="heading" tabular>{formatDistance(r.distanceKm)}</Txt>
            <Txt variant="small" color="muted">{estimateEtaMinutes(r.distanceKm)} min de trajet</Txt>
          </View>
        </View>
        <View>
          <Txt variant="strong">{r.scheduledAt ? formatDateTime(r.scheduledAt) : "Dès maintenant"}, pour {r.durationHours} h</Txt>
          <Txt color="muted" numberOfLines={1}>{r.address}</Txt>
        </View>
        <View style={styles.tags}>
          {r.scheduledAt === null ? <Tag icon={Zap} label="Immédiat" tone="sun" /> : null}
          {r.recurrence !== "NONE" ? <Tag icon={Repeat} label={RECURRENCE_LABELS[r.recurrence]} tone="brand" /> : null}
          {extras.map((label) => <Tag key={label} label={label} />)}
        </View>
        <View style={styles.line}>
          <Button title="Ignorer" variant="ghost" onPress={() => decline.mutate(r.id)} disabled={accept.isPending} />
          <Button title="Accepter" style={styles.flex} loading={accept.isPending} onPress={() => accept.mutate(r.id, { onSuccess: () => onAccepted(r) })} />
        </View>
      </View>
    </View>
  );
});

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  card: { borderRadius: radius.lg, borderWidth: 1.5, borderColor: c.line, backgroundColor: c.card, overflow: "hidden" },
  exclusive: { flexDirection: "row", gap: space.sm, paddingVertical: 9, paddingHorizontal: space.lg, backgroundColor: c.sun },
  body: { padding: space.lg, gap: space.md },
  line: { flexDirection: "row", alignItems: "center", gap: space.md },
  away: { flex: 1, alignItems: "flex-end" },
  tags: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
}));
