"use client";

import { LogOut, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export function AppHeader({
  subtitle,
  userName,
  onLogout,
  right,
}: {
  subtitle: string;
  userName: string;
  onLogout: () => void;
  right?: ReactNode;
}) {
  return (
    <header className="absolute inset-x-0 top-0 z-[1000] flex items-center gap-2 p-3">
      <div className="flex min-w-0 items-center gap-2 rounded-2xl bg-white/95 px-3 py-2 shadow-md backdrop-blur">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500 text-white">
          <Sparkles className="h-4 w-4" aria-hidden />
        </span>
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-bold text-slate-900">CleanNow</p>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
          <p className="truncate text-xs font-medium text-slate-700">{userName}</p>
        </div>
      </div>
      <div className="ml-auto flex shrink-0 items-center gap-2">
        {right}
        <button
          type="button"
          onClick={onLogout}
          className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/95 text-slate-600 shadow-md backdrop-blur hover:text-red-600"
          aria-label="Se déconnecter"
          title="Se déconnecter"
        >
          <LogOut className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </header>
  );
}
