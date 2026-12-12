import { Redirect, Stack } from "expo-router";
import { useSession } from "../../src/store/session";
import { colors } from "../../src/theme";

export default function AuthLayout() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.user?.role);
  if (status === "authenticated") return <Redirect href={role === "CLEANER" ? "/radar" : "/order"} />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
