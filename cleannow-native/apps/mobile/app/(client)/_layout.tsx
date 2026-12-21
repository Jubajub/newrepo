import { Redirect, Stack } from "expo-router";
import { useSession } from "../../src/store/session";
import { useColors } from "../../src/theme";

export default function ClientLayout() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.user?.role);
  const colors = useColors();
  if (status !== "authenticated") return <Redirect href="/login" />;
  if (role === "CLEANER") return <Redirect href="/radar" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}
