import type { Metadata } from "next";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Inscription · CleanNow" };

export default function RegisterPage() {
  return <RegisterForm />;
}
