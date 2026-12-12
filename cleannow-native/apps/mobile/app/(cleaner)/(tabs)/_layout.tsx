import Tabs from "expo-router/js-tabs";
import { Radar, Wallet } from "lucide-react-native";
import { colors } from "../../../src/theme";

export default function CleanerTabs() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="radar" options={{ title: "Radar", tabBarIcon: ({ color, size }) => <Radar color={color} size={size} /> }} />
      <Tabs.Screen name="earnings" options={{ title: "Revenus", tabBarIcon: ({ color, size }) => <Wallet color={color} size={size} /> }} />
    </Tabs>
  );
}
