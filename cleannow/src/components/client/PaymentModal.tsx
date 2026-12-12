"use client";

import { useState } from "react";
import { CreditCard, Lock } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { formatEuro } from "@/lib/format";

/**
 * Simulation d'autorisation bancaire (empreinte de carte).
 * Aucun appel à un vrai prestataire de paiement : le montant est seulement
 * « bloqué » puis capturé à la fin de la mission.
 */
export function PaymentModal({
  amount,
  onClose,
  onConfirm,
}: {
  amount: number;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    setPending(true);
    setError(null);
    try {
      // Petite latence pour simuler la banque.
      await new Promise((resolve) => window.setTimeout(resolve, 900));
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le paiement n'a pas pu être autorisé.");
      setPending(false);
    }
  }

  return (
    <Modal title="Autorisation du paiement" onClose={pending ? () => undefined : onClose}>
      <div className="space-y-4">
        <div className="rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 p-4 text-white shadow-lg">
          <div className="flex items-center justify-between">
            <CreditCard className="h-6 w-6" aria-hidden />
            <span className="text-xs uppercase tracking-widest text-slate-300">Carte de test</span>
          </div>
          <p className="mt-6 font-mono text-lg tracking-widest">4242 4242 4242 4242</p>
          <div className="mt-2 flex justify-between text-xs text-slate-300">
            <span>CLIENT DÉMO</span>
            <span>12/30</span>
          </div>
        </div>
        <p className="text-sm text-slate-600">
          Une empreinte de <strong className="text-slate-900">{formatEuro(amount)}</strong> sera réalisée. Le montant ne
          sera débité qu&apos;à la fin de la mission, et libéré en cas d&apos;annulation.
        </p>
        {error ? <Alert>{error}</Alert> : null}
        <button
          type="button"
          onClick={() => void confirm()}
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? <Spinner className="text-white" label="Autorisation en cours…" /> : <><Lock className="h-4 w-4" aria-hidden /> Autoriser {formatEuro(amount)}</>}
        </button>
        <p className="text-center text-xs text-slate-400">Paiement simulé — aucune donnée bancaire réelle n&apos;est utilisée.</p>
      </div>
    </Modal>
  );
}
