"use client";

import { ChevronDown, ChevronUp } from "lucide-react";
import { useState, type ReactNode } from "react";

/**
 * Panneau inférieur type « bottom-sheet » sur mobile,
 * panneau latéral flottant sur grand écran.
 */
export function BottomSheet({ children, header }: { children: ReactNode; header?: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <section
      className={`absolute inset-x-0 bottom-0 z-[1000] flex flex-col rounded-t-3xl bg-white shadow-[0_-8px_30px_rgba(15,23,42,0.15)] transition-[max-height] duration-300 md:inset-x-auto md:bottom-4 md:left-4 md:top-24 md:w-[420px] md:rounded-3xl ${
        collapsed ? "max-h-24 md:max-h-24" : "max-h-[58dvh] md:max-h-none"
      }`}
    >
      <button
        type="button"
        onClick={() => setCollapsed((c) => !c)}
        className="flex w-full flex-col items-center pt-2 pb-1 text-slate-400"
        aria-label={collapsed ? "Déplier le panneau" : "Replier le panneau"}
      >
        <span className="h-1.5 w-10 rounded-full bg-slate-200" />
        {collapsed ? <ChevronUp className="h-4 w-4" aria-hidden /> : <ChevronDown className="h-4 w-4" aria-hidden />}
      </button>
      {header ? <div className="px-5 pb-2">{header}</div> : null}
      <div className={`flex-1 overflow-y-auto px-5 pb-6 ${collapsed ? "hidden" : ""}`}>{children}</div>
    </section>
  );
}
