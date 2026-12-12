"use client";

import { useState } from "react";
import { CheckCircle2, Navigation, Phone, PlayCircle } from "lucide-react";
import type { BookingStatus } from "@prisma/client";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { STATUS_LABELS } from "@/lib/booking-state";
import { optionList } from "@/lib/booking-ui";
import type { BookingDTO } from "@/lib/dto";
import { formatDateTime, formatEuro, formatKm } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { StatusBadge } from "@/components/ui/StatusBadge";

type Step = Extract<BookingStatus, "ON_THE_WAY" | "IN_PROGRESS" | "COMPLETED">;

const NEXT_ACTION: Partial<Record<BookingStatus, { to: Step; label: string; icon: typeof Navigation; confirm?: string }>> = {
  ACCEPTED: { to: "ON_THE_WAY", label: "Je suis en route", icon: Navigation },
  ON_THE_WAY: { to: "IN_PROGRESS", label: "Démarrer le ménage", icon: PlayCircle },
  IN_PROGRESS: {
    to: "COMPLETED",
    label: "Terminer la mission",
    icon: CheckCircle2,
    confirm: "Confirmer la fin de la mission ? Le paiement du client sera capturé.",
  },
};

export function ActiveMission({ booking, onUpdated }: { booking: BookingDTO; onUpdated: (booking: BookingDTO) => void }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const action = NEXT_ACTION[booking.status];
  const options = optionList(booking.options);

  async function advance() {
    if (!action) return;
    if (action.confirm && !window.confirm(action.confirm)) return;
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch<{ booking: BookingDTO }>(`/api/bookings/${booking.id}/status`, {
        method: "POST",
        space: "cleaner",
        body: { status: action.to },
      });
      onUpdated(result.booking);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  const Icon = action?.icon;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Mission en cours</p>
          <h2 className="text-lg font-semibold text-slate-900">{STATUS_LABELS[booking.status]}</h2>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="space-y-2 rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
        <p className="font-semibold text-slate-900">{booking.address}</p>
        {booking.cleanerDistanceKm !== null && booking.status !== "IN_PROGRESS" ? (
          <p>
            {booking.cleanerDistanceKm < 0.05
              ? "Vous êtes arrivé(e) à l'adresse."
              : `À ${formatKm(booking.cleanerDistanceKm)} · environ ${booking.etaMinutes} min`}
          </p>
        ) : null}
        {booking.scheduledAt ? <p>Planifiée le {formatDateTime(booking.scheduledAt)}</p> : null}
        <p>
          {booking.durationHours} h{options.length > 0 ? ` · ${options.join(", ")}` : ""}
        </p>
        <div className="flex items-center justify-between border-t border-slate-200 pt-2">
          <span>Client : {booking.client.fullName}</span>
          {booking.client.phone ? (
            <a href={`tel:${booking.client.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1 font-medium text-emerald-700">
              <Phone className="h-4 w-4" aria-hidden /> Appeler
            </a>
          ) : null}
        </div>
        <div className="flex items-center justify-between">
          <span>Votre gain net</span>
          <strong className="text-base text-emerald-700">{formatEuro(booking.cleanerPayout)}</strong>
        </div>
      </div>

      {booking.status === "ON_THE_WAY" ? (
        <Alert tone="info">Position GPS simulée : vous vous rapprochez automatiquement de l&apos;adresse.</Alert>
      ) : null}
      {error ? <Alert>{error}</Alert> : null}

      {action && Icon ? (
        <button
          type="button"
          onClick={() => void advance()}
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 text-base font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-60"
        >
          {pending ? <Spinner className="text-white" /> : <Icon className="h-5 w-5" aria-hidden />}
          {action.label}
        </button>
      ) : null}
    </div>
  );
}
