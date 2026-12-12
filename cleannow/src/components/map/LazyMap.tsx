"use client";

import dynamic from "next/dynamic";
import { Spinner } from "@/components/ui/Spinner";

/** Leaflet manipule `window` : chargement uniquement côté navigateur. */
export const LazyMap = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-slate-100">
      <Spinner label="Chargement de la carte…" />
    </div>
  ),
});
