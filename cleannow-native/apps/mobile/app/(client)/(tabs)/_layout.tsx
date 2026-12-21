import { CalendarDays, SprayCan, User } from "../../../src/components/ui/icons";
import { TabsLayout } from "../../../src/components/ui/TabsLayout";
import { useActiveBookings } from "../../../src/hooks/queries";

export default function ClientTabs() {
  const unread = useActiveBookings().data?.reduce((sum, b) => sum + b.unreadMessages, 0);
  return (
    <TabsLayout
      items={[
        { name: "order", title: "Commander", icon: SprayCan },
        { name: "bookings", title: "Réservations", icon: CalendarDays, badge: unread },
        { name: "account", title: "Compte", icon: User },
      ]}
    />
  );
}
