import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { FlatList, Pressable, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isAssignedStatus, type MessageDTO } from "@cleannow/shared";
import { Empty, Failure, Header, IconButton, Screen, Skeleton, Txt } from "../../src/components/ui";
import { ArrowUp, MessageCircle } from "../../src/components/ui/icons";
import { useBooking, useMessages, useSendMessage } from "../../src/hooks/queries";
import { useBookingRoom } from "../../src/hooks/useRealtime";
import { api } from "../../src/lib/api";
import { setUnread } from "../../src/lib/bookingCache";
import { firstName, formatDay, formatTime } from "../../src/lib/format";
import { getSocket } from "../../src/lib/socket";
import { useLive } from "../../src/store/live";
import { useSession } from "../../src/store/session";
import { fonts, makeStyles, radius, space, useColors } from "../../src/theme";

const QUICK_REPLIES = {
  CLIENT: ["Je vous attends", "Le digicode est dans les consignes", "Je suis joignable par téléphone"],
  CLEANER: ["J'arrive", "Je suis devant la porte", "J'aurai 10 min de retard"],
} as const;
const TYPING_EVERY_MS = 2_000;

function Bubble({ message: m, mine, newDay }: { message: MessageDTO; mine: boolean; newDay: boolean }) {
  const styles = useStyles();
  const sending = m.id.startsWith("envoi-");
  return (
    <View>
      {newDay ? <Txt variant="caption" color="muted" center style={styles.day}>{formatDay(m.createdAt)}</Txt> : null}
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Txt color={mine ? "brandInk" : "ink"}>{m.body}</Txt>
      </View>
      <Txt variant="caption" color="muted" style={mine && styles.stampMine}>
        {sending ? "Envoi…" : `${formatTime(m.createdAt)}${mine && m.readAt !== null ? ", lu" : ""}`}
      </Txt>
    </View>
  );
}

export default function ChatScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  const { id = "" } = useLocalSearchParams<{ id: string }>();
  const user = useSession((s) => s.user);
  const [text, setText] = useState("");
  const lastTyping = useRef(0);
  const booking = useBooking(id).data;
  const query = useMessages(id);
  const send = useSendMessage(id, (body) => setText((current) => current || body));
  const typing = useLive((s) => s.typing[id] ?? false);
  useBookingRoom(id, booking?.status);

  const messages = query.data ?? [];
  const lastReceived = messages.findLast((m) => m.senderId !== user?.id);
  const hasUnread = lastReceived !== undefined && lastReceived.readAt === null;

  const markRead = useEffectEvent(() => {
    setUnread(id, () => 0);
    void api.readMessages(id).catch(() => undefined);
  });
  useEffect(() => {
    useLive.getState().setOpenChat(id);
    return () => useLive.getState().setOpenChat(null);
  }, [id]);
  useEffect(() => {
    if (hasUnread) markRead();
  }, [hasUnread, lastReceived?.id]);

  if (!user) return <Redirect href="/login" />;
  const isCleaner = user.role === "CLEANER";
  const other = isCleaner ? booking?.client : booking?.cleaner;
  const open = booking !== undefined && (isAssignedStatus(booking.status) || booking.status === "COMPLETED");

  const submit = (body: string) => {
    if (body.trim().length === 0) return;
    setText("");
    send.mutate(body.trim());
  };
  const onType = (value: string) => {
    setText(value);
    const now = Date.now();
    if (now - lastTyping.current < TYPING_EVERY_MS) return;
    lastTyping.current = now;
    getSocket()?.emit("message:typing", { bookingId: id });
  };

  return (
    <Screen>
      <Header
        title={other ? firstName(other.fullName) : "Messages"}
        subtitle={typing ? "écrit un message…" : booking?.address}
        backTo={isCleaner ? `/mission/${id}` : `/booking/${id}`}
      />
      <FlatList
        inverted={messages.length > 0}
        data={messages.toReversed()}
        keyExtractor={(m) => m.id}
        renderItem={({ item, index }) => {
          const previous = messages[messages.length - 2 - index];
          return <Bubble message={item} mine={item.senderId === user.id} newDay={!previous || formatDay(previous.createdAt) !== formatDay(item.createdAt)} />;
        }}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          query.isError ? (
            <Failure error={query.error} onRetry={() => void query.refetch()} />
          ) : query.isPending ? (
            <Skeleton height={56} />
          ) : (
            <Empty icon={MessageCircle} title="Dites bonjour" message={other ? `Votre conversation avec ${firstName(other.fullName)} reste privée.` : "Votre conversation reste privée."} />
          )
        }
      />
      {open ? (
        <View style={[styles.composer, { paddingBottom: Math.max(bottom, space.md) }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.replies} keyboardShouldPersistTaps="handled">
            {QUICK_REPLIES[isCleaner ? "CLEANER" : "CLIENT"].map((reply) => (
              <Pressable key={reply} onPress={() => submit(reply)} accessibilityRole="button" style={({ pressed }) => [styles.reply, pressed && styles.pressed]}>
                <Txt variant="smallStrong" color="brandText">{reply}</Txt>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.inputRow}>
            <TextInput
              value={text}
              onChangeText={onType}
              onSubmitEditing={() => submit(text)}
              submitBehavior="submit"
              placeholder="Votre message"
              placeholderTextColor={colors.faint}
              accessibilityLabel="Votre message"
              maxLength={1000}
              style={styles.input}
            />
            <IconButton icon={ArrowUp} label="Envoyer" tone="brand" onPress={() => submit(text)} />
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  list: { flexGrow: 1, padding: space.lg, gap: space.md },
  day: { paddingVertical: space.md },
  bubble: { maxWidth: "82%", paddingVertical: 9, paddingHorizontal: space.md, borderRadius: 18 },
  mine: { alignSelf: "flex-end", borderBottomRightRadius: 5, backgroundColor: c.brand },
  theirs: { alignSelf: "flex-start", borderBottomLeftRadius: 5, backgroundColor: c.sunken },
  stampMine: { alignSelf: "flex-end" },
  composer: { borderTopWidth: 1, borderTopColor: c.line, paddingTop: space.md, gap: space.md },
  replies: { gap: space.sm, paddingHorizontal: space.lg },
  reply: { minHeight: 38, justifyContent: "center", paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: c.brandSoft },
  pressed: { opacity: 0.6 },
  inputRow: { flexDirection: "row", alignItems: "center", gap: space.sm, paddingHorizontal: space.lg },
  input: { flex: 1, height: 46, paddingHorizontal: space.lg, borderRadius: radius.pill, backgroundColor: c.sunken, color: c.ink, fontFamily: fonts.body, fontSize: 16, outlineWidth: 0, outlineStyle: "solid" },
}));
