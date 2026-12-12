"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Brush, LogIn, User } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { MeDTO } from "@/lib/dto";
import { homePathForRole } from "@/lib/session-token";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { AuthShell, inputClass, primaryButtonClass } from "./AuthShell";

const DEMO_PASSWORD = "demo1234";

const DEMO_ACCOUNTS = [
  { key: "client", label: "Client", name: "Claire", email: "client@cleannow.fr", icon: User },
  { key: "a", label: "Prestataire A", name: "Amina", email: "prestataire.a@cleannow.fr", icon: Brush },
  { key: "b", label: "Prestataire B", name: "Julien", email: "prestataire.b@cleannow.fr", icon: Brush },
] as const;

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function login(credentials: { email: string; password: string }, key: string) {
    setPending(key);
    setError(null);
    try {
      const me = await apiFetch<MeDTO>("/api/auth/login", { method: "POST", body: credentials });
      router.push(homePathForRole(me.role));
    } catch (err) {
      setError(errorMessage(err));
      setPending(null);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void login({ email, password }, "form");
  }

  return (
    <AuthShell title="Connexion à CleanNow" subtitle="Le ménage à la demande, en quelques minutes.">
      <section aria-labelledby="demo-title" className="mb-6">
        <h2 id="demo-title" className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Comptes de démonstration — connexion en 1 clic
        </h2>
        <div className="grid grid-cols-3 gap-2">
          {DEMO_ACCOUNTS.map((account) => {
            const Icon = account.icon;
            return (
              <button
                key={account.key}
                type="button"
                disabled={pending !== null}
                onClick={() => void login({ email: account.email, password: DEMO_PASSWORD }, account.key)}
                className="flex flex-col items-center gap-1 rounded-2xl border border-slate-200 px-2 py-3 text-center transition hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-60"
              >
                {pending === account.key ? <Spinner /> : <Icon className="h-5 w-5 text-emerald-600" aria-hidden />}
                <span className="text-sm font-semibold text-slate-800">{account.label}</span>
                <span className="text-xs text-slate-500">{account.name}</span>
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Astuce : connectez le client dans un onglet et un prestataire dans un autre pour tester le flux complet. Pour
          deux prestataires simultanés, utilisez une fenêtre de navigation privée.
        </p>
      </section>

      <div className="relative mb-6 text-center text-xs text-slate-400">
        <span className="relative z-10 bg-white px-2">ou avec votre compte</span>
        <span className="absolute inset-x-0 top-1/2 h-px bg-slate-200" aria-hidden />
      </div>

      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
            Adresse e-mail
          </label>
          <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="vous@exemple.fr" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
            Mot de passe
          </label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <button type="submit" disabled={pending !== null} className={primaryButtonClass}>
          {pending === "form" ? <Spinner className="text-white" /> : <LogIn className="h-5 w-5" aria-hidden />}
          Se connecter
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Pas encore de compte ?{" "}
        <Link href="/register" className="font-semibold text-emerald-700 hover:underline">
          Créer un compte
        </Link>
      </p>
    </AuthShell>
  );
}
