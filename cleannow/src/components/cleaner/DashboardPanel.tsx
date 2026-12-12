"use client";

import { BadgeCheck, Briefcase, CalendarCheck, Euro, History, Star } from "lucide-react";
import type { DashboardDTO } from "@/lib/dto";
import { formatDate, formatEuro } from "@/lib/format";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { StarsDisplay } from "@/components/ui/Stars";

function StatTile({ icon: Icon, label, value, hint }: { icon: typeof Euro; label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 p-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
      </p>
      <p className="mt-1 text-xl font-bold text-slate-900">{value}</p>
      {hint ? <p className="text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function DashboardPanel({ dashboard }: { dashboard: DashboardDTO }) {
  const { profile } = dashboard;
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <h2 className="text-lg font-semibold text-slate-900">Tableau de bord</h2>
        {profile.verified ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Vérifié
          </span>
        ) : (
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">Vérification en attente</span>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <StatTile icon={Euro} label="Gains du jour" value={formatEuro(dashboard.earningsToday)} hint={`${dashboard.jobsToday} mission${dashboard.jobsToday > 1 ? "s" : ""} aujourd'hui`} />
        <StatTile icon={Briefcase} label="Gains totaux" value={formatEuro(dashboard.earningsTotal)} />
        <StatTile icon={Star} label="Note moyenne" value={profile.ratingAvg > 0 ? `${profile.ratingAvg.toFixed(2)} / 5` : "—"} />
        <StatTile icon={CalendarCheck} label="Missions réalisées" value={profile.completedJobsCount.toString()} />
      </div>

      <section>
        <h3 className="mb-2 text-sm font-medium text-slate-700">Historique des prestations</h3>
        {dashboard.history.length === 0 ? (
          <EmptyState icon={History} title="Aucune prestation terminée">
            Vos missions terminées s&apos;afficheront ici.
          </EmptyState>
        ) : (
          <ul className="space-y-2">
            {dashboard.history.map((b) => (
              <li key={b.id} className="rounded-2xl border border-slate-200 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{formatDate(b.updatedAt)}</span>
                  <StatusBadge status={b.status} />
                </div>
                <p className="truncate text-xs text-slate-500">{b.address}</p>
                <div className="mt-1 flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {b.durationHours} h · {b.client.fullName}
                  </span>
                  <span className="font-semibold text-emerald-700">{b.status === "COMPLETED" ? `+${formatEuro(b.cleanerPayout)}` : "—"}</span>
                </div>
                {b.review ? (
                  <div className="mt-2 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">
                    <StarsDisplay value={b.review.rating} size={12} />
                    {b.review.comment ? <p className="mt-0.5">« {b.review.comment} »</p> : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
