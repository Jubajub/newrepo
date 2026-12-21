import { Redirect, Stack } from "expo-router";
import { useMissionTracking } from "../../src/hooks/useMissionTracking";
import { useSession } from "../../src/store/session";
import { useColors } from "../../src/theme";

function CleanerStack() {
  const colors = useColors();
  useMissionTracking();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />;
}

export default function CleanerLayout() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.user?.role);
  if (status !== "authenticated") return <Redirect href="/login" />;
  if (role !== "CLEANER") return <Redirect href="/order" />;
  return <CleanerStack />;
}
