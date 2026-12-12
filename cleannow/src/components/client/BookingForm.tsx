"use client";

import { useMemo, useState } from "react";
import { CalendarClock, Clock, Minus, Plus, ShieldCheck, Zap } from "lucide-react";
import { apiFetch, ApiClientError, errorMessage } from "@/lib/api-client";
import type { BookingDTO, GeocodeResultDTO } from "@/lib/dto";
import { DEFAULT_OPTIONS, OPTION_KEYS, OPTION_LABELS, type BookingOptions, type OptionKey } from "@/lib/options";
import { computePrice, MAX_DURATION_HOURS, MIN_DURATION_HOURS, OPTION_PRICES_CENTS } from "@/lib/pricing";
import { formatEuro } from "@/lib/format";
import { scheduleDefaults } from "@/lib/booking-ui";
import type { LatLng } from "@/lib/geo";
import { Alert } from "@/components/ui/Alert";
import { PriceSummary } from "@/components/ui/PriceSummary";
import { AddressSearch } from "./AddressSearch";
import { PaymentModal } from "./PaymentModal";

type Mode = "NOW" | "SCHEDULED";

export interface SelectedLocation extends LatLng {
  address: string;
}

export function BookingForm({
  location,
  resolvingAddress,
  nearbyCount,
  onAddressSelected,
  onCreated,
}: {
  location: SelectedLocation;
  resolvingAddress: boolean;
  nearbyCount: number | null;
  onAddressSelected: (result: GeocodeResultDTO) => void;
  onCreated: (booking: BookingDTO) => void;
}) {
  const [durationHours, setDurationHours] = useState(2);
  const [mode, setMode] = useState<Mode>("NOW");
  const [scheduledAt, setScheduledAt] = useState("");
  const [minDate, setMinDate] = useState("");
  const [options, setOptions] = useState<BookingOptions>(DEFAULT_OPTIONS);
  const [showPayment, setShowPayment] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const price = useMemo(() => computePrice(durationHours, options), [durationHours, options]);

  function chooseMode(next: Mode) {
    setMode(next);
    if (next === "SCHEDULED") {
      const { min, suggestion } = scheduleDefaults();
      setMinDate(min);
      if (!scheduledAt) setScheduledAt(suggestion);
    }
  }

  function toggleOption(key: OptionKey) {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  function openPayment() {
    setError(null);
    setFieldErrors({});
    if (mode === "SCHEDULED" && !scheduledAt) {
      setFieldErrors({ scheduledAt: "Choisissez une date et une heure." });
      return;
    }
    setShowPayment(true);
  }

  async function createBooking() {
    try {
      const { booking } = await apiFetch<{ booking: BookingDTO }>("/api/bookings", {
        method: "POST",
        space: "client",
        body: {
          address: location.address,
          lat: location.lat,
          lng: location.lng,
          durationHours,
          mode,
          scheduledAt: mode === "SCHEDULED" ? new Date(scheduledAt).toISOString() : undefined,
          options,
        },
      });
      setShowPayment(false);
      onCreated(booking);
    } catch (err) {
      setShowPayment(false);
      setError(errorMessage(err));
      if (err instanceof ApiClientError) setFieldErrors(err.details);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900">Réserver un ménage</h2>
        <p className="text-sm text-slate-500">
          {nearbyCount === null
            ? "Recherche des prestataires à proximité…"
            : nearbyCount === 0
              ? "Aucun prestataire disponible à proximité pour le moment."
              : `${nearbyCount} prestataire${nearbyCount > 1 ? "s" : ""} disponible${nearbyCount > 1 ? "s" : ""} près de vous.`}
        </p>
      </div>

      <AddressSearch address={location.address} resolving={resolvingAddress} onSelect={onAddressSelected} />
      {fieldErrors.address ? <p className="text-xs text-red-600">{fieldErrors.address}</p> : null}

      <section>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium text-slate-700">
          <Clock className="h-4 w-4" aria-hidden /> Durée
        </h3>
        <div className="flex items-center justify-between rounded-2xl border border-slate-200 p-2">
          <button
            type="button"
            onClick={() => setDurationHours((d) => Math.max(MIN_DURATION_HOURS, d - 1))}
            disabled={durationHours <= MIN_DURATION_HOURS}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 disabled:opacity-40"
            aria-label="Diminuer la durée"
          >
            <Minus className="h-4 w-4" aria-hidden />
          </button>
          <span className="text-lg font-semibold text-slate-900" aria-live="polite">
            {durationHours} heure{durationHours > 1 ? "s" : ""}
          </span>
          <button
            type="button"
            onClick={() => setDurationHours((d) => Math.min(MAX_DURATION_HOURS, d + 1))}
            disabled={durationHours >= MAX_DURATION_HOURS}
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700 disabled:opacity-40"
            aria-label="Augmenter la durée"
          >
            <Plus className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-slate-700">Quand ?</h3>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { value: "NOW", label: "Maintenant", icon: Zap },
              { value: "SCHEDULED", label: "Planifier", icon: CalendarClock },
            ] as const
          ).map((opt) => {
            const Icon = opt.icon;
            const active = mode === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => chooseMode(opt.value)}
                className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                  active ? "border-emerald-500 bg-emerald-50 text-emerald-800" : "border-slate-200 text-slate-600 hover:border-slate-300"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden /> {opt.label}
              </button>
            );
          })}
        </div>
        {mode === "SCHEDULED" ? (
          <div className="mt-2">
            <label htmlFor="scheduledAt" className="sr-only">
              Date et heure
            </label>
            <input
              id="scheduledAt"
              type="datetime-local"
              value={scheduledAt}
              min={minDate}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
            />
            {fieldErrors.scheduledAt ? <p className="mt-1 text-xs text-red-600">{fieldErrors.scheduledAt}</p> : null}
          </div>
        ) : null}
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-slate-700">Options</h3>
        <div className="space-y-2">
          {OPTION_KEYS.map((key) => (
            <label
              key={key}
              className={`flex cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition ${
                options[key] ? "border-emerald-500 bg-emerald-50" : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={options[key]}
                  onChange={() => toggleOption(key)}
                  className="h-4 w-4 accent-emerald-600"
                />
                {OPTION_LABELS[key]}
              </span>
              <span className="text-slate-500">+{formatEuro(OPTION_PRICES_CENTS[key] / 100)}</span>
            </label>
          ))}
        </div>
      </section>

      <PriceSummary price={price} />

      {error ? <Alert>{error}</Alert> : null}

      <button
        type="button"
        onClick={openPayment}
        disabled={resolvingAddress}
        className="sticky bottom-0 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3.5 font-semibold text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-60"
      >
        <ShieldCheck className="h-5 w-5" aria-hidden />
        Commander · {formatEuro(price.totalPrice)}
      </button>

      {showPayment ? (
        <PaymentModal amount={price.totalPrice} onClose={() => setShowPayment(false)} onConfirm={createBooking} />
      ) : null}
    </div>
  );
}
