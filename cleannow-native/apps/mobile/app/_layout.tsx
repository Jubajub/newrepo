import { Figtree_400Regular } from "@expo-google-fonts/figtree/400Regular";
import { Figtree_600SemiBold } from "@expo-google-fonts/figtree/600SemiBold";
import { Gabarito_700Bold } from "@expo-google-fonts/gabarito/700Bold";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Empty, FeedbackHost, Torchon, Txt } from "../src/components/ui";
import { CloudOff } from "../src/components/ui/icons";
import { useBootstrap } from "../src/hooks/useBootstrap";
import { useRealtime } from "../src/hooks/useRealtime";
import { persistOptions, queryClient } from "../src/lib/queryClient";
import { useSession } from "../src/store/session";
import { makeStyles, MAX_WIDTH, space, useScheme } from "../src/theme";

function Splash() {
  const styles = useStyles();
  return (
    <View style={styles.splash}>
      <Txt variant="display" color="brandInk">CleanNow</Txt>
      <Torchon color="sun" style={styles.splashMark} />
    </View>
  );
}

function Navigator() {
  const styles = useStyles();
  const { error, retry } = useBootstrap();
  const status = useSession((s) => s.status);
  useRealtime();

  if (error !== null) {
    return (
      <View style={styles.center}>
        <Empty icon={CloudOff} title="Serveur injoignable" message={error} action={{ label: "Réessayer", onPress: retry }} />
      </View>
    );
  }
  if (status === "loading") return <Splash />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: styles.content }} />;
}

export default function RootLayout() {
  const styles = useStyles();
  const scheme = useScheme();
  const [fontsLoaded, fontError] = useFonts({ Figtree_400Regular, Figtree_600SemiBold, Gabarito_700Bold });
  return (
    <SafeAreaProvider>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <StatusBar style={scheme === "dark" ? "light" : "dark"} />
        <View style={styles.page}>
          <View style={styles.app}>
            {fontsLoaded || fontError ? <Navigator /> : <Splash />}
            <FeedbackHost />
          </View>
        </View>
      </PersistQueryClientProvider>
    </SafeAreaProvider>
  );
}

const useStyles = makeStyles((c) => ({
  page: { flex: 1, alignItems: "center", backgroundColor: c.sunken },
  app: { flex: 1, width: "100%", maxWidth: MAX_WIDTH, backgroundColor: c.bg },
  content: { backgroundColor: c.bg },
  center: { flex: 1, justifyContent: "center" },
  splash: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg, backgroundColor: c.brand },
  splashMark: { width: 172 },
}));
