import Tabs from "expo-router/js-tabs";
import { History, Sparkles } from "lucide-react-native";
import { colors } from "../../../src/theme";

export default function ClientTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="order" options={{ title: "Commander", tabBarIcon: ({ color, size }) => <Sparkles color={color} size={size} /> }} />
      <Tabs.Screen name="history" options={{ title: "Historique", tabBarIcon: ({ color, size }) => <History color={color} size={size} /> }} />
    </Tabs>
  );
}
