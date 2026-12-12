"use client";

import { useState } from "react";
import { BadgeCheck, CalendarClock, Check, CreditCard, Phone, Plus, Star, XCircle } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { STATUS_LABELS, TRACKING_STEPS } from "@/lib/booking-state";
import { optionList } from "@/lib/booking-ui";
import type { BookingDTO } from "@/lib/dto";
import { formatDateTime, formatEuro, formatKm } from "@/lib/format";
import { Alert } from "@/components/ui/Alert";
import { Spinner } from "@/components/ui/Spinner";
import { StarsDisplay } from "@/components/ui/Stars";

const STEP_HINTS: Record<BookingDTO["status"], string> = {
  PENDING: "Nous contactons les prestataires proches…",
  ACCEPTED: "Votre prestataire se prépare.",
  ON_THE_WAY: "Votre prestataire arrive.",
  IN_PROGRESS: "Le ménage est en cours.",
  COMPLETED: "Mission terminée, merci !",
  CANCELLED: "Réservation annulée.",
};

const PAYMENT_LABELS = {
  AUTHORIZED: "Montant autorisé (non débité)",
  CAPTURED: "Paiement débité",
  REFUNDED: "Autorisation annulée / remboursé",
} as const;

export function TrackingPanel({
  booking,
  onUpdated,
  onNewBooking,
  onRate,
}: {
  booking: BookingDTO;
  onUpdated: (booking: BookingDTO) => void;
  onNewBooking: () => void;
  onRate: () => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentIndex = TRACKING_STEPS.indexOf(booking.status);
  const cancellable = booking.status === "PENDING" || booking.status === "ACCEPTED";
  const finished = booking.status === "COMPLETED" || booking.status === "CANCELLED";
  const options = optionList(booking.options);

  async function cancel() {
    if (!window.confirm("Annuler cette réservation ? L'autorisation de paiement sera libérée.")) return;
    setCancelling(true);
    setError(null);
    try {
      const result = await apiFetch<{ booking: BookingDTO }>(`/api/bookings/${booking.id}/cancel`, {
        method: "POST",
        space: "client",
      });
      onUpdated(result.booking);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Suivi en direct</p>
        <h2 className="text-lg font-semibold text-slate-900">
          {booking.status === "CANCELLED" ? "Réservation annulée" : STATUS_LABELS[booking.status]}
        </h2>
        {booking.status === "ON_THE_WAY" && booking.etaMinutes !== null && booking.cleanerDistanceKm !== null ? (
          <p className="text-sm text-emerald-700">
            {booking.cleanerDistanceKm < 0.05
              ? "Votre prestataire est arrivé à l'adresse."
              : `Arrivée estimée dans ${booking.etaMinutes} min · ${formatKm(booking.cleanerDistanceKm)}`}
          </p>
        ) : null}
        {booking.scheduledAt ? (
          <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-600">
            <CalendarClock className="h-4 w-4" aria-hidden /> Planifiée le {formatDateTime(booking.scheduledAt)}
          </p>
        ) : null}
      </div>

      {booking.status !== "CANCELLED" ? (
        <ol className="space-y-0" aria-label="Étapes de la mission">
          {TRACKING_STEPS.map((step, index) => {
            const done = index < currentIndex || booking.status === "COMPLETED";
            const current = index === currentIndex && booking.status !== "COMPLETED";
            return (
              <li key={step} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold ${
                      done
                        ? "border-emerald-500 bg-emerald-500 text-white"
                        : current
                          ? "border-emerald-500 bg-white text-emerald-600"
                          : "border-slate-200 bg-white text-slate-400"
                    }`}
                  >
                    {done ? <Check className="h-4 w-4" aria-hidden /> : current ? <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-500" /> : index + 1}
                  </span>
                  {index < TRACKING_STEPS.length - 1 ? (
                    <span className={`h-6 w-0.5 ${done ? "bg-emerald-500" : "bg-slate-200"}`} aria-hidden />
                  ) : null}
                </div>
                <div className="pb-2">
                  <p className={`text-sm font-medium ${done || current ? "text-slate-900" : "text-slate-400"}`}>
                    {STATUS_LABELS[step]}
                  </p>
                  {current ? <p className="text-xs text-slate-500">{STEP_HINTS[step]}</p> : null}
                </div>
              </li>
            );
          })}
        </ol>
      ) : null}

      {booking.status === "PENDING" ? <Spinner label="Recherche d'un prestataire disponible…" /> : null}

      {booking.cleaner ? (
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-700">
            {booking.cleaner.fullName.charAt(0)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 font-semibold text-slate-900">
              {booking.cleaner.fullName}
              {booking.cleaner.verified ? <BadgeCheck className="h-4 w-4 text-sky-500" aria-label="Profil vérifié" /> : null}
            </p>
            <p className="flex items-center gap-1 text-xs text-slate-500">
              <StarsDisplay value={booking.cleaner.ratingAvg} />
              {booking.cleaner.ratingAvg.toFixed(1)} · {booking.cleaner.completedJobsCount} missions
            </p>
          </div>
          {booking.cleaner.phone && !finished ? (
            <a
              href={`tel:${booking.cleaner.phone.replace(/\s/g, "")}`}
              className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-600 text-white"
              aria-label={`Appeler ${booking.cleaner.fullName}`}
            >
              <Phone className="h-4 w-4" aria-hidden />
            </a>
          ) : null}
        </div>
      ) : null}

      <div className="space-y-1 rounded-2xl bg-slate-50 p-4 text-sm text-slate-600">
        <p className="font-medium text-slate-900">{booking.address}</p>
        <p>
          {booking.durationHours} h de ménage{options.length > 0 ? ` · ${options.join(", ")}` : ""}
        </p>
        <p className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1">
            <CreditCard className="h-4 w-4" aria-hidden />
            {booking.payment ? PAYMENT_LABELS[booking.payment.status] : "Paiement"}
          </span>
          <strong className="text-slate-900">{formatEuro(booking.totalPrice)}</strong>
        </p>
      </div>

      {error ? <Alert>{error}</Alert> : null}

      {booking.status === "COMPLETED" && !booking.review ? (
        <button
          type="button"
          onClick={onRate}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 font-semibold text-white hover:bg-amber-600"
        >
          <Star className="h-5 w-5" aria-hidden /> Noter la prestation
        </button>
      ) : null}
      {booking.review ? (
        <Alert tone="success">
          Merci pour votre avis ({booking.review.rating}/5){booking.review.comment ? ` : « ${booking.review.comment} »` : "."}
        </Alert>
      ) : null}

      {cancellable ? (
        <button
          type="button"
          onClick={() => void cancel()}
          disabled={cancelling}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-red-200 px-4 py-3 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-60"
        >
          {cancelling ? <Spinner /> : <XCircle className="h-5 w-5" aria-hidden />} Annuler la réservation
        </button>
      ) : null}

      {finished || booking.scheduledAt ? (
        <button
          type="button"
          onClick={onNewBooking}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-800"
        >
          <Plus className="h-5 w-5" aria-hidden /> Nouvelle réservation
        </button>
      ) : null}
    </div>
  );
}
