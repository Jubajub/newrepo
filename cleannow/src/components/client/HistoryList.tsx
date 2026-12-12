"use client";

import { ChevronRight, History } from "lucide-react";
import type { BookingDTO } from "@/lib/dto";
import { formatDate, formatEuro } from "@/lib/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StarsDisplay } from "@/components/ui/Stars";

export function HistoryList({ bookings, onSelect }: { bookings: BookingDTO[]; onSelect: (booking: BookingDTO) => void }) {
  if (bookings.length === 0) {
    return (
      <EmptyState icon={History} title="Aucune réservation pour l'instant">
        Vos ménages passés apparaîtront ici.
      </EmptyState>
    );
  }
  return (
    <ul className="space-y-2">
      {bookings.map((b) => (
        <li key={b.id}>
          <button
            type="button"
            onClick={() => onSelect(b)}
            className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 p-3 text-left transition hover:border-emerald-300 hover:bg-emerald-50/40"
          >
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">{formatDate(b.scheduledAt ?? b.createdAt)}</span>
                <StatusBadge status={b.status} />
              </div>
              <p className="truncate text-xs text-slate-500">{b.address}</p>
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  {b.durationHours} h{b.cleaner ? ` · ${b.cleaner.fullName}` : ""}
                </span>
                <span className="font-semibold text-slate-900">{formatEuro(b.totalPrice)}</span>
              </div>
              {b.review ? <StarsDisplay value={b.review.rating} size={12} /> : null}
            </div>
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
