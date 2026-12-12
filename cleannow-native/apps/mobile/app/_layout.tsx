import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Sparkles } from "lucide-react-native";
import { ErrorState } from "../src/components/ui";
import { useBootstrap } from "../src/hooks/useBootstrap";
import { ApiError } from "../src/lib/http";
import { useSession } from "../src/store/session";
import { colors } from "../src/theme";

function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15_000,
        retry: (failureCount, error) => {
          // Inutile de réessayer une erreur métier (4xx) ; on réessaie les erreurs réseau/serveur.
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
          return failureCount < 2;
        },
      },
      mutations: { retry: false },
    },
  });
}

function Splash() {
  return (
    <View style={styles.splash}>
      <Sparkles size={48} color={colors.white} />
      <Text style={styles.brand}>CleanNow</Text>
    </View>
  );
}

function RootNavigator() {
  const { error, retry } = useBootstrap();
  const status = useSession((s) => s.status);

  if (error) return <ErrorState message={error} onRetry={retry} />;
  if (status === "loading") return <Splash />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(client)" />
      <Stack.Screen name="(cleaner)" />
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="dark" />
        <RootNavigator />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary, gap: 12 },
  brand: { color: colors.white, fontSize: 32, fontWeight: "800", letterSpacing: 0.5 },
});
