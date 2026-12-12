"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Brush, User, UserPlus } from "lucide-react";
import { apiFetch, ApiClientError, errorMessage } from "@/lib/api-client";
import type { MeDTO } from "@/lib/dto";
import { homePathForRole } from "@/lib/session-token";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { AuthShell, inputClass, primaryButtonClass } from "./AuthShell";

type RegisterRole = "CLIENT" | "CLEANER";

export function RegisterForm() {
  const router = useRouter();
  const [role, setRole] = useState<RegisterRole>("CLIENT");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);
    setFieldErrors({});
    try {
      const me = await apiFetch<MeDTO>("/api/auth/register", {
        method: "POST",
        body: { role, fullName, email, phone, password },
      });
      router.push(homePathForRole(me.role));
    } catch (err) {
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setFieldErrors(err.details);
      setPending(false);
    }
  }

  const fieldError = (name: string) =>
    fieldErrors[name] ? <p className="mt-1 text-xs text-red-600">{fieldErrors[name]}</p> : null;

  return (
    <AuthShell title="Créer un compte" subtitle="Rejoignez CleanNow en tant que client ou prestataire.">
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <fieldset>
          <legend className="mb-2 text-sm font-medium text-slate-700">Je suis…</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "CLIENT", label: "Client", hint: "Je réserve un ménage", icon: User },
                { value: "CLEANER", label: "Prestataire", hint: "Je propose mes services", icon: Brush },
              ] as const
            ).map((option) => {
              const Icon = option.icon;
              const active = role === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRole(option.value)}
                  className={`flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition ${
                    active ? "border-emerald-500 bg-emerald-50 ring-2 ring-emerald-500/20" : "border-slate-200 hover:border-slate-300"
                  }`}
                >
                  <Icon className="h-5 w-5 text-emerald-600" aria-hidden />
                  <span className="font-semibold text-slate-800">{option.label}</span>
                  <span className="text-xs text-slate-500">{option.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>
        <div>
          <label htmlFor="fullName" className="mb-1 block text-sm font-medium text-slate-700">
            Nom complet
          </label>
          <input id="fullName" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} className={inputClass} placeholder="Marie Martin" />
          {fieldError("fullName")}
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">
            Adresse e-mail
          </label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} placeholder="vous@exemple.fr" />
          {fieldError("email")}
        </div>
        <div>
          <label htmlFor="phone" className="mb-1 block text-sm font-medium text-slate-700">
            Téléphone <span className="font-normal text-slate-400">(facultatif)</span>
          </label>
          <input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} placeholder="06 12 34 56 78" />
          {fieldError("phone")}
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">
            Mot de passe
          </label>
          <input id="password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} placeholder="8 caractères minimum" />
          {fieldError("password")}
        </div>
        {error ? <Alert>{error}</Alert> : null}
        <button type="submit" disabled={pending} className={primaryButtonClass}>
          {pending ? <Spinner className="text-white" /> : <UserPlus className="h-5 w-5" aria-hidden />}
          Créer mon compte
        </button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Déjà inscrit ?{" "}
        <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
          Se connecter
        </Link>
      </p>
    </AuthShell>
  );
}
