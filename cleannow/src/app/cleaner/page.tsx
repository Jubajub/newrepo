import type { Metadata } from "next";
import { CleanerApp } from "@/components/cleaner/CleanerApp";

export const metadata: Metadata = { title: "Espace prestataire · CleanNow" };

export default function CleanerPage() {
  return <CleanerApp />;
}
