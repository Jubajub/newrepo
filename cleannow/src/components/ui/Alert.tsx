import { AlertTriangle, CheckCircle2, Info, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";

type Tone = "error" | "success" | "info";

const STYLES: Record<Tone, string> = {
  error: "border-red-200 bg-red-50 text-red-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
};

export function Alert({
  tone = "error",
  children,
  onRetry,
}: {
  tone?: Tone;
  children: ReactNode;
  onRetry?: () => void;
}) {
  const Icon = tone === "error" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${STYLES[tone]}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="flex-1">{children}</div>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1 font-medium underline-offset-2 hover:underline">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
        </button>
      ) : null}
    </div>
  );
}
