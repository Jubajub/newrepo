import { Link } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Lock, Mail, Phone, User } from "lucide-react-native";
import { registerSchema, type RegisterInput } from "@cleannow/shared";
import { Button, Card, Chip, Field, InlineNotice } from "../../src/components/ui";
import { useAuthActions } from "../../src/hooks/useAuthActions";
import { errorMessage } from "../../src/lib/http";
import { colors, spacing } from "../../src/theme";

type FormKey = "email" | "password" | "fullName" | "phone";

export default function RegisterScreen() {
  const { register } = useAuthActions();
  const [form, setForm] = useState<Record<FormKey, string>>({ email: "", password: "", fullName: "", phone: "" });
  const [role, setRole] = useState<RegisterInput["role"]>("CLIENT");
  const [errors, setErrors] = useState<Partial<Record<FormKey, string>>>({});

  const update = (key: FormKey) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  const submit = () => {
    const parsed = registerSchema.safeParse({ ...form, role });
    if (!parsed.success) {
      const next: Partial<Record<FormKey, string>> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === "email" || key === "password" || key === "fullName" || key === "phone") next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    register.mutate(parsed.data);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={styles.title}>Créer un compte</Text>
          <Card style={styles.card}>
            <Text style={styles.label}>Je suis…</Text>
            <View style={styles.row}>
              <Chip label="Client" selected={role === "CLIENT"} onPress={() => setRole("CLIENT")} />
              <Chip label="Prestataire de ménage" selected={role === "CLEANER"} onPress={() => setRole("CLEANER")} />
            </View>
            <Field label="Nom complet" value={form.fullName} onChangeText={update("fullName")} placeholder="Camille Durand" error={errors.fullName} icon={<User size={18} color={colors.textMuted} />} />
            <Field label="Adresse e-mail" value={form.email} onChangeText={update("email")} autoCapitalize="none" keyboardType="email-address" placeholder="vous@exemple.fr" error={errors.email} icon={<Mail size={18} color={colors.textMuted} />} />
            <Field label="Téléphone" value={form.phone} onChangeText={update("phone")} keyboardType="phone-pad" placeholder="06 12 34 56 78" error={errors.phone} icon={<Phone size={18} color={colors.textMuted} />} />
            <Field label="Mot de passe (8 caractères min.)" value={form.password} onChangeText={update("password")} secureTextEntry placeholder="••••••••" error={errors.password} icon={<Lock size={18} color={colors.textMuted} />} />
            {register.error ? <InlineNotice tone="danger" message={errorMessage(register.error)} /> : null}
            <Button title="Créer mon compte" onPress={submit} loading={register.isPending} />
            <Link href="/login" style={styles.link}>
              Déjà inscrit ? Se connecter
            </Link>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: 26, fontWeight: "800", color: colors.text, marginTop: spacing.lg },
  card: { gap: spacing.md },
  label: { fontSize: 13, fontWeight: "600", color: colors.textMuted },
  row: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  link: { color: colors.primaryDark, fontWeight: "600", textAlign: "center", paddingVertical: spacing.sm },
});
