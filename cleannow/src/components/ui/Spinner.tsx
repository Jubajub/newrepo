import { Loader2 } from "lucide-react";

export function Spinner({ label, className = "" }: { label?: string; className?: string }) {
  return (
    <span role="status" className={`inline-flex items-center gap-2 ${className || "text-slate-500"}`}>
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      {label ? <span className="text-sm">{label}</span> : <span className="sr-only">Chargement…</span>}
    </span>
  );
}

export function FullScreenLoader({ label = "Chargement…" }: { label?: string }) {
  return (
    <div className="flex h-dvh items-center justify-center bg-slate-50">
      <Spinner label={label} />
    </div>
  );
}
