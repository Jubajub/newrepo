"use client";

import { useEffect, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { GeocodeResultDTO } from "@/lib/dto";
import { Spinner } from "@/components/ui/Spinner";

export function AddressSearch({
  address,
  resolving,
  onSelect,
}: {
  address: string;
  resolving: boolean;
  onSelect: (result: GeocodeResultDTO) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodeResultDTO[]>([]);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim();
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      if (q.length < 3) {
        setResults([]);
        setError(null);
        return;
      }
      setSearching(true);
      apiFetch<{ results: GeocodeResultDTO[] }>(`/api/geocode/search?q=${encodeURIComponent(q)}`, {
        space: "client",
        signal: controller.signal,
      })
        .then((data) => {
          setResults(data.results);
          setError(data.results.length === 0 ? "Aucune adresse trouvée." : null);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setError(errorMessage(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Adresse d&apos;intervention</p>
          {resolving ? <Spinner label="Recherche de l'adresse…" /> : <p className="truncate text-sm font-medium text-slate-900" title={address}>{address}</p>}
          <p className="text-xs text-slate-500">Touchez la carte pour déplacer le point, ou recherchez :</p>
        </div>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ex. : 20 rue Mercière, Lyon"
          aria-label="Rechercher une adresse"
          className="w-full rounded-xl border border-slate-200 py-2.5 pl-9 pr-9 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
        />
        {searching ? <Spinner className="absolute right-3 top-1/2 -translate-y-1/2" /> : null}
      </div>
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
      {results.length > 0 ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200">
          {results.map((r) => (
            <li key={`${r.lat},${r.lng}`}>
              <button
                type="button"
                onClick={() => {
                  onSelect(r);
                  setResults([]);
                  setQuery("");
                }}
                className="w-full px-3 py-2 text-left text-sm text-slate-700 hover:bg-emerald-50"
              >
                {r.label}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
