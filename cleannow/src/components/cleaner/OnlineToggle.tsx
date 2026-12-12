"use client";

import { Power } from "lucide-react";
import { Spinner } from "@/components/ui/Spinner";

export function OnlineToggle({
  online,
  pending,
  disabled,
  onToggle,
}: {
  online: boolean;
  pending: boolean;
  disabled?: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={online}
      onClick={onToggle}
      disabled={pending || disabled}
      className={`flex h-11 items-center gap-2 rounded-2xl px-3 font-semibold shadow-md transition disabled:opacity-70 ${
        online ? "bg-emerald-600 text-white" : "bg-white/95 text-slate-700 backdrop-blur"
      }`}
    >
      {pending ? <Spinner className={online ? "text-white" : "text-slate-500"} /> : <Power className="h-4 w-4" aria-hidden />}
      <span className="whitespace-nowrap text-sm">{online ? "En ligne" : "Hors ligne"}</span>
      <span className={`relative h-5 w-9 rounded-full transition ${online ? "bg-emerald-300" : "bg-slate-300"}`} aria-hidden>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${online ? "left-[18px]" : "left-0.5"}`} />
      </span>
    </button>
  );
}
