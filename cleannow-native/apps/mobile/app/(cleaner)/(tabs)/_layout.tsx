import { CalendarDays, Radar, User, Wallet } from "../../../src/components/ui/icons";
import { TabsLayout } from "../../../src/components/ui/TabsLayout";
import { useActiveBookings, useRadar } from "../../../src/hooks/queries";

export default function CleanerTabs() {
  const unread = useActiveBookings().data?.reduce((sum, b) => sum + b.unreadMessages, 0);
  // Lit le cache rempli par l'écran Radar et le temps réel, sans requête supplémentaire.
  const requests = useRadar(false).data?.length;
  return (
    <TabsLayout
      items={[
        { name: "radar", title: "Radar", icon: Radar, badge: requests },
        { name: "agenda", title: "Agenda", icon: CalendarDays, badge: unread },
        { name: "earnings", title: "Revenus", icon: Wallet },
        { name: "profile", title: "Compte", icon: User },
      ]}
    />
  );
}
