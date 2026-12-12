import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Lock, Mail, Sparkles, User, Zap } from "lucide-react-native";
import { loginSchema, type DemoAccountKey } from "@cleannow/shared";
import { Button, Card, Field, InlineNotice } from "../../src/components/ui";
import { API_URL } from "../../src/config/api";
import { useAuthActions } from "../../src/hooks/useAuthActions";
import { errorMessage } from "../../src/lib/http";
import { colors, spacing } from "../../src/theme";

const DEMO_BUTTONS: { account: DemoAccountKey; title: string; subtitle: string }[] = [
  { account: "client", title: "Démo Client", subtitle: "Julien · client@demo.fr" },
  { account: "cleaner1", title: "Démo Prestataire 1", subtitle: "Claire · claire@demo.fr" },
  { account: "cleaner2", title: "Démo Prestataire 2", subtitle: "Nadia · nadia@demo.fr" },
];

export default function LoginScreen() {
  const { login, demo } = useAuthActions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [pendingDemo, setPendingDemo] = useState<DemoAccountKey | null>(null);

  const submit = () => {
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errors: { email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "password") errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    login.mutate(parsed.data);
  };

  const runDemo = (account: DemoAccountKey) => {
    setPendingDemo(account);
    demo.mutate(account, { onSettled: () => setPendingDemo(null) });
  };

  const error = login.error ?? demo.error;

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.hero}>
            <View style={styles.logo}>
              <Sparkles size={34} color={colors.white} />
            </View>
            <Text style={styles.title}>CleanNow</Text>
            <Text style={styles.subtitle}>Un prestataire de ménage chez vous, en quelques minutes.</Text>
          </View>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Tester en 2 secondes</Text>
            {DEMO_BUTTONS.map((d) => (
              <Button
                key={d.account}
                title={`${d.title} — ${d.subtitle}`}
                variant={d.account === "client" ? "primary" : "secondary"}
                icon={d.account === "client" ? <User size={18} color={colors.white} /> : <Zap size={18} color={colors.primaryDark} />}
                loading={pendingDemo === d.account}
                disabled={pendingDemo !== null || login.isPending}
                onPress={() => runDemo(d.account)}
              />
            ))}
          </Card>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Connexion</Text>
            <Field
              label="Adresse e-mail"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="vous@exemple.fr"
              error={fieldErrors.email}
              icon={<Mail size={18} color={colors.textMuted} />}
            />
            <Field
              label="Mot de passe"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="password"
              placeholder="••••••••"
              error={fieldErrors.password}
              icon={<Lock size={18} color={colors.textMuted} />}
              onSubmitEditing={submit}
            />
            {error ? <InlineNotice tone="danger" message={errorMessage(error)} /> : null}
            <Button title="Se connecter" onPress={submit} loading={login.isPending} disabled={pendingDemo !== null} />
            <Link href="/register" style={styles.link}>
              Pas encore de compte ? Créer un compte
            </Link>
          </Card>
          <Text style={styles.footer}>Serveur : {API_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  hero: { alignItems: "center", gap: spacing.sm, marginTop: spacing.lg },
  logo: { width: 68, height: 68, borderRadius: 20, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 30, fontWeight: "800", color: colors.text },
  subtitle: { fontSize: 15, color: colors.textMuted, textAlign: "center" },
  card: { gap: spacing.md },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text },
  link: { color: colors.primaryDark, fontWeight: "600", textAlign: "center", paddingVertical: spacing.sm },
  footer: { textAlign: "center", color: colors.textMuted, fontSize: 12 },
});
