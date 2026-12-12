"use client";

import { CalendarClock, Clock, MapPin, Radar, Wallet, WifiOff } from "lucide-react";
import type { FeedItemDTO } from "@/lib/dto";
import { formatDateTime, formatEuro, formatKm } from "@/lib/format";
import { optionList } from "@/lib/booking-ui";
import { EmptyState } from "@/components/ui/EmptyState";
import { Spinner } from "@/components/ui/Spinner";

export function FeedList({
  online,
  loading,
  items,
  acceptingId,
  blocked,
  highlightedId,
  onAccept,
  onHighlight,
}: {
  online: boolean;
  loading: boolean;
  items: FeedItemDTO[];
  acceptingId: string | null;
  blocked: boolean;
  highlightedId: string | null;
  onAccept: (id: string) => void;
  onHighlight: (id: string) => void;
}) {
  if (!online) {
    return (
      <EmptyState icon={WifiOff} title="Vous êtes hors ligne">
        Passez en ligne pour recevoir les demandes de ménage autour de vous.
      </EmptyState>
    );
  }
  if (loading && items.length === 0) return <Spinner label="Recherche des demandes à proximité…" />;
  if (items.length === 0) {
    return (
      <EmptyState icon={Radar} title="Aucune demande pour le moment">
        Les nouvelles demandes apparaissent automatiquement (actualisation toutes les 3 secondes).
      </EmptyState>
    );
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => {
        const options = optionList(item.options);
        return (
          <li
            key={item.id}
            className={`rounded-2xl border p-4 transition ${highlightedId === item.id ? "border-amber-400 bg-amber-50/50" : "border-slate-200"}`}
          >
            <button type="button" onClick={() => onHighlight(item.id)} className="w-full space-y-2 text-left">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500">Demande de {item.clientFirstName}</p>
                  <p className="flex items-center gap-1 text-sm font-semibold text-slate-900">
                    <MapPin className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
                    <span className="line-clamp-2">{item.address}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-emerald-700">{formatEuro(item.cleanerPayout)}</p>
                  <p className="text-xs text-slate-500">gain net</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Radar className="h-3.5 w-3.5" aria-hidden /> {formatKm(item.distanceKm)} · ~{item.etaMinutes} min
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" aria-hidden /> {item.durationHours} h
                </span>
                <span className="inline-flex items-center gap-1">
                  {item.scheduledAt ? (
                    <>
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden /> {formatDateTime(item.scheduledAt)}
                    </>
                  ) : (
                    <>
                      <Wallet className="h-3.5 w-3.5" aria-hidden /> Immédiat
                    </>
                  )}
                </span>
              </div>
              {options.length > 0 ? (
                <div className="flex flex-wrap gap-1">
                  {options.map((o) => (
                    <span key={o} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {o}
                    </span>
                  ))}
                </div>
              ) : null}
            </button>
            <button
              type="button"
              onClick={() => onAccept(item.id)}
              disabled={acceptingId !== null || blocked}
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {acceptingId === item.id ? <Spinner className="text-white" /> : null}
              Accepter la mission
            </button>
          </li>
        );
      })}
    </ul>
  );
}
