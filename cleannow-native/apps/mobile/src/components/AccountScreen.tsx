import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { signOut } from "../hooks/useAuthActions";
import { confirmAction } from "../store/feedback";
import { useSession } from "../store/session";
import { useSettings, type ThemePreference } from "../store/settings";
import { useTrip } from "../store/trip";
import { makeStyles, space, useColors } from "../theme";
import { Avatar, Button, Header, PersonName, Screen, Segmented, Txt } from "./ui";
import { LogOut, Mail, Phone } from "./ui/icons";

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: "system", label: "Système" },
  { value: "light", label: "Clair" },
  { value: "dark", label: "Sombre" },
];

/** Écran Compte, commun aux deux rôles ; `children` reçoit la partie propre à chacun. */
export function AccountScreen({ children }: { children?: ReactNode }) {
  const styles = useStyles();
  const colors = useColors();
  const user = useSession((s) => s.user);
  const theme = useSettings((s) => s.theme);
  const setTheme = useSettings((s) => s.setTheme);
  const travelling = useTrip((s) => s.bookingId !== null);
  if (!user) return null;

  const leave = async () => {
    const ok = await confirmAction({
      title: "Se déconnecter ?",
      message: travelling ? "Votre trajet en cours ne sera plus partagé avec le client." : "Vous pourrez vous reconnecter à tout moment.",
      confirmLabel: "Me déconnecter",
    });
    if (!ok) return;
    await signOut();
    router.replace("/login");
  };

  return (
    <Screen>
      <Header title="Compte" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.identity}>
          <Avatar name={user.fullName} size={64} />
          <View style={styles.flex}>
            <PersonName name={user.fullName} verified={user.cleanerProfile?.verified} />
            <View style={styles.line}>
              <Mail size={15} color={colors.muted} />
              <Txt variant="small" color="muted" numberOfLines={1}>{user.email}</Txt>
            </View>
            <View style={styles.line}>
              <Phone size={15} color={colors.muted} />
              <Txt variant="small" color="muted">{user.phone}</Txt>
            </View>
          </View>
        </View>
        {children}
        <View style={styles.group}>
          <Txt variant="heading">Apparence</Txt>
          <Segmented label="Apparence" options={THEMES} value={theme} onChange={setTheme} />
        </View>
        <Button title="Se déconnecter" variant="ghost" icon={LogOut} onPress={() => void leave()} />
      </ScrollView>
    </Screen>
  );
}

/** Ligne d'une liste ouvrant une fiche. */
export function PersonLink({ name, detail, onPress }: { name: string; detail: ReactNode; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.link, pressed && styles.pressed]}>
      <Avatar name={name} size={44} />
      <View style={styles.flex}>
        <Txt variant="strong">{name}</Txt>
        {detail}
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1, gap: 2 },
  content: { padding: space.lg, gap: space.xl },
  identity: { flexDirection: "row", alignItems: "center", gap: space.lg },
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  group: { gap: space.md },
  link: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.sm },
  pressed: { opacity: 0.6, backgroundColor: c.sunken },
}));
