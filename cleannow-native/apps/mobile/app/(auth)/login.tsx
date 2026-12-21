import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { loginSchema, type DemoAccountKey } from "@cleannow/shared";
import { API_URL } from "../../src/config/api";
import { Button, Field, Screen, Txt } from "../../src/components/ui";
import { ClothArt } from "../../src/components/ui/ClothArt";
import { ChevronRight, House, SprayCan } from "../../src/components/ui/icons";
import { useAuthActions } from "../../src/hooks/useAuthActions";
import { errorMessage } from "../../src/lib/http";
import { makeStyles, MAX_WIDTH, radius, space, useColors } from "../../src/theme";

const DEMO: { account: DemoAccountKey; title: string; subtitle: string; icon: typeof House }[] = [
  { account: "client", title: "Démo Client", subtitle: "Commander et suivre un ménage", icon: House },
  { account: "cleaner1", title: "Démo Prestataire 1", subtitle: "Claire, à 1 km du centre de Nice", icon: SprayCan },
  { account: "cleaner2", title: "Démo Prestataire 2", subtitle: "Nadia, pour tester la concurrence", icon: SprayCan },
];

export default function LoginScreen() {
  const styles = useStyles();
  const colors = useColors();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invalid, setInvalid] = useState<string | null>(null);
  const { login, demo } = useAuthActions();
  const failure = login.error ?? demo.error;
  const error = invalid ?? (failure ? errorMessage(failure) : null);

  const submit = () => {
    const parsed = loginSchema.safeParse({ email, password });
    setInvalid(parsed.success ? null : (parsed.error.issues[0]?.message ?? "Formulaire invalide."));
    if (parsed.success) login.mutate(parsed.data);
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: bottom + space.xl }} keyboardShouldPersistTaps="handled">
        <View style={[styles.hero, { paddingTop: top + space.lg }]}>
          <ClothArt width={Math.min(width, MAX_WIDTH)} />
          <View style={styles.heroText}>
            <Txt variant="display" color="brandInk" accessibilityRole="header">Un ménage,{"\n"}maintenant.</Txt>
            <Txt color="brandInk">Un prestataire vérifié près de chez vous, suivi en direct jusqu'à votre porte.</Txt>
          </View>
        </View>

        <View style={styles.body}>
          <Txt variant="heading">Essayer en un geste</Txt>
          <View style={styles.demos}>
            {DEMO.map(({ account, title, subtitle, icon: Icon }, i) => (
              <Pressable
                key={account}
                onPress={() => demo.mutate(account)}
                disabled={demo.isPending}
                accessibilityRole="button"
                accessibilityLabel={title}
                style={({ pressed }) => [styles.demo, i > 0 && styles.separator, (pressed || demo.isPending) && styles.dim]}
              >
                <Icon size={24} color={colors.brandText} />
                <View style={styles.flex}>
                  <Txt variant="strong">{title}</Txt>
                  <Txt variant="small" color="muted">{subtitle}</Txt>
                </View>
                <ChevronRight size={20} color={colors.faint} />
              </Pressable>
            ))}
          </View>

          <Txt variant="heading" style={styles.section}>Se connecter</Txt>
          <Field label="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="vous@exemple.fr" />
          <Field label="Mot de passe" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
          {error !== null ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{error}</Txt> : null}
          <Button title="Se connecter" onPress={submit} loading={login.isPending} />
          <Button title="Créer un compte" variant="ghost" onPress={() => router.push("/register")} />
          {__DEV__ ? <Txt variant="caption" color="muted" center>API : {API_URL}</Txt> : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const useStyles = makeStyles((c) => ({
  flex: { flex: 1 },
  hero: { backgroundColor: c.brand },
  heroText: { padding: space.xl, paddingTop: space.lg, gap: space.sm },
  body: { padding: space.lg, paddingTop: space.xl, gap: space.md },
  section: { marginTop: space.lg },
  demos: { borderRadius: radius.md, backgroundColor: c.sunken, overflow: "hidden" },
  demo: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg },
  separator: { borderTopWidth: 1, borderTopColor: c.line },
  dim: { opacity: 0.6 },
}));
