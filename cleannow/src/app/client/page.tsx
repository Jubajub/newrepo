import type { Metadata } from "next";
import { ClientApp } from "@/components/client/ClientApp";

export const metadata: Metadata = { title: "Espace client · CleanNow" };

export default function ClientPage() {
  return <ClientApp />;
}
