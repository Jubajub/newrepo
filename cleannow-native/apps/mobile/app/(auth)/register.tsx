import { useState } from "react";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { registerSchema } from "@cleannow/shared";
import { Button, Field, Header, Screen, Segmented, Txt } from "../../src/components/ui";
import { useAuthActions } from "../../src/hooks/useAuthActions";
import { errorMessage } from "../../src/lib/http";
import { space } from "../../src/theme";

type Role = "CLIENT" | "CLEANER";
type FieldName = "fullName" | "phone" | "email" | "password";

const ROLES = [
  { value: "CLIENT", label: "Je cherche un ménage" },
  { value: "CLEANER", label: "Je propose mes services" },
] as const;

export default function RegisterScreen() {
  const { bottom } = useSafeAreaInsets();
  const { register } = useAuthActions();
  const [role, setRole] = useState<Role>("CLIENT");
  const [values, setValues] = useState<Record<FieldName, string>>({ fullName: "", phone: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});

  const field = (name: FieldName) => ({
    value: values[name],
    onChangeText: (text: string) => {
      setValues((v) => ({ ...v, [name]: text }));
      setErrors((e) => ({ ...e, [name]: undefined }));
    },
    error: errors[name] ?? null,
  });

  const submit = () => {
    const parsed = registerSchema.safeParse({ ...values, role });
    if (parsed.success) {
      setErrors({});
      register.mutate(parsed.data);
    } else {
      setErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
    }
  };

  return (
    <Screen>
      <Header title="Créer un compte" backTo="/login" />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: bottom + space.xl }} keyboardShouldPersistTaps="handled">
        <Segmented label="Type de compte" options={ROLES} value={role} onChange={setRole} />
        <Field label="Nom complet" autoComplete="name" placeholder="Camille Roux" {...field("fullName")} />
        <Field label="Téléphone" autoComplete="tel" keyboardType="phone-pad" placeholder="06 12 34 56 78" {...field("phone")} />
        <Field label="E-mail" autoComplete="email" autoCapitalize="none" keyboardType="email-address" placeholder="vous@exemple.fr" {...field("email")} />
        <Field label="Mot de passe (8 caractères minimum)" autoComplete="new-password" secureTextEntry onSubmitEditing={submit} {...field("password")} />
        {register.error ? <Txt variant="small" color="danger" accessibilityLiveRegion="polite">{errorMessage(register.error)}</Txt> : null}
        <Button title="Créer mon compte" onPress={submit} loading={register.isPending} />
      </ScrollView>
    </Screen>
  );
}
