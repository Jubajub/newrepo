import { Redirect } from "expo-router";
import { LoadingState } from "../src/components/ui";
import { useSession } from "../src/store/session";

export default function Index() {
  const status = useSession((s) => s.status);
  const role = useSession((s) => s.user?.role);
  if (status === "loading") return <LoadingState />;
  if (status === "anonymous") return <Redirect href="/login" />;
  return <Redirect href={role === "CLEANER" ? "/radar" : "/order"} />;
}
