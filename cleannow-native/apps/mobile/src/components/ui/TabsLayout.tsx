import Tabs from "expo-router/js-tabs";
import type { LucideIcon } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, useColors } from "../../theme";

export interface TabItem {
  name: string;
  title: string;
  icon: LucideIcon;
  badge?: number;
}

export function TabsLayout({ items }: { items: TabItem[] }) {
  const colors = useColors();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        lazy: true,
        freezeOnBlur: true,
        tabBarActiveTintColor: colors.brandText,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: fonts.strong, fontSize: 12, lineHeight: 18 },
        tabBarStyle: { height: 68 + bottom, paddingTop: 4, paddingBottom: bottom + 6, backgroundColor: colors.bg, borderTopColor: colors.line },
        tabBarBadgeStyle: { backgroundColor: colors.sun, color: colors.sunInk, fontFamily: fonts.strong },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {items.map(({ name, title, icon: Icon, badge }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarBadge: badge || undefined, tabBarIcon: ({ color, size }) => <Icon color={color} size={size} /> }}
        />
      ))}
    </Tabs>
  );
}
