import { Redirect, Stack } from "expo-router";
import { useSession } from "../../src/store/session";
import { useColors } from "../../src/theme";

export default function AuthLayout() {
  const status = useSession((s) => s.status);
  const colors = useColors();
  if (status === "authenticated") return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
