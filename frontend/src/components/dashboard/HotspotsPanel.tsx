"use client";

import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, qs } from "@/lib/api";
import type { Hotspot } from "@/lib/types";
import { Alert, categoryLabel, inputClass, Spinner } from "../ui";

interface Result {
  clusters: Hotspot[];
  analysedReports: number;
  days: number;
  source: "ai-service" | "fallback";
}

export function HotspotsPanel() {
  const [days, setDays] = useState(30);
  const [radius, setRadius] = useState(500);
  const [data, setData] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api
      .get<Result>(`/api/analytics/hotspots${qs({ days, radius })}`, ctrl.signal)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => e.name !== "AbortError" && setError(e instanceof ApiError ? e.message : "Couldn't load hotspots."))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [days, radius]);

  return (
    <section className="space-y-4" aria-label="Hotspots">
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Time window" value={days} onChange={(e) => setDays(Number(e.target.value))} className={`${inputClass} !w-auto !py-2 text-sm`}>
          {[7, 30, 90, 365].map((d) => <option key={d} value={d}>Last {d} days</option>)}
        </select>
        <select aria-label="Cluster radius" value={radius} onChange={(e) => setRadius(Number(e.target.value))} className={`${inputClass} !w-auto !py-2 text-sm`}>
          {[250, 500, 1000, 2000].map((m) => <option key={m} value={m}>Within {m} m</option>)}
        </select>
        {loading && <Spinner className="h-4 w-4 text-sky-400" />}
      </div>

      {error && <Alert>{error}</Alert>}
      {data?.source === "fallback" && <Alert tone="info">The analysis service is offline, so a simpler grid-based grouping is shown.</Alert>}

      {data && (
        <p className="text-sm text-zinc-500">
          {data.clusters.length} hotspot{data.clusters.length === 1 ? "" : "s"} found across {data.analysedReports} located reports. Urgent reports count for more.
        </p>
      )}

      <ol className="space-y-3">
        {data?.clusters.map((c, i) => (
          <li key={`${c.lat},${c.lng}`} className="rounded-2xl border border-white/5 bg-zinc-900/50 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium text-white">Hotspot {i + 1} <span className="font-normal text-zinc-500">· {c.count} reports{c.emergencies ? `, ${c.emergencies} emergencies` : ""}</span></h3>
              <a href={`https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lng}#map=16/${c.lat}/${c.lng}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-sky-400 hover:underline">
                View on map <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </div>
            <p className="mt-2 text-sm text-zinc-400">
              {Object.entries(c.categories).slice(0, 4).map(([k, v]) => `${categoryLabel(k)} (${v})`).join(", ") || "No categories"} · about {Math.round(c.radiusMeters)} m across
            </p>
          </li>
        ))}
      </ol>
      {data && data.clusters.length === 0 && !loading && (
        <div className="rounded-2xl border border-white/5 bg-zinc-900/50 p-10 text-center text-sm text-zinc-500">No clusters in this period. Try a longer window or a wider radius.</div>
      )}
    </section>
  );
}
