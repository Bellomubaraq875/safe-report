"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PUBLIC_STATUS_LABEL, REPORT_STATUSES } from "@/lib/constants";
import type { Summary } from "@/lib/types";
import { cn } from "@/lib/utils";

export function StatsCards({ version }: { version: number }) {
  const [s, setS] = useState<Summary | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get<Summary>("/api/analytics/summary", ctrl.signal)
      .then((d) => {
        setS(d);
        setFailed(false);
      })
      .catch((e) => e.name !== "AbortError" && setFailed(true));
    return () => ctrl.abort();
  }, [version]);

  if (failed) return <p className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">Couldn&apos;t load the overview. Reports below still work.</p>;
  if (!s) return <div className="h-28 animate-pulse rounded-2xl bg-zinc-900/60" aria-hidden />;

  const max = Math.max(1, ...s.daily.map((d) => d.count));
  const cards = [
    { label: "Open emergencies", value: s.openEmergencies, tone: s.openEmergencies > 0 ? "text-red-400" : "text-white" },
    { label: "Open, unassigned", value: s.unassignedOpen, tone: s.unassignedOpen > 0 ? "text-amber-400" : "text-white" },
    { label: "Total reports", value: s.total, tone: "text-white" },
    { label: "Avg. time to close", value: s.avgResolutionHours === null ? "–" : s.avgResolutionHours < 48 ? `${s.avgResolutionHours} h` : `${Math.round(s.avgResolutionHours / 24)} d`, tone: "text-white" },
  ];

  return (
    <section aria-label="Overview" className="grid gap-4 lg:grid-cols-[2fr_1fr]">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-white/5 bg-zinc-900/50 p-4">
            <p className="text-xs text-zinc-500">{c.label}</p>
            <p className={cn("mt-1 text-3xl font-semibold", c.tone)}>{c.value}</p>
          </div>
        ))}
        <div className="col-span-2 rounded-2xl border border-white/5 bg-zinc-900/50 p-4 sm:col-span-4 lg:col-span-2 xl:col-span-4">
          <ul className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-zinc-400">
            {REPORT_STATUSES.map((st) => (
              <li key={st}>
                {PUBLIC_STATUS_LABEL[st]}: <span className="font-medium text-zinc-200">{s.byStatus[st]}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <figure className="rounded-2xl border border-white/5 bg-zinc-900/50 p-4">
        <figcaption className="text-xs text-zinc-500">Reports per day, last 30 days</figcaption>
        <svg viewBox="0 0 300 70" className="mt-3 h-20 w-full" role="img" aria-label={`Daily reports, peak ${max}`}>
          {s.daily.map((d, i) => {
            const h = (d.count / max) * 60;
            return (
              <rect key={d.date} x={i * 10 + 1} y={65 - h} width={8} height={Math.max(h, d.count ? 2 : 1)} rx={1.5} className={d.count ? "fill-sky-500" : "fill-zinc-800"}>
                <title>{`${d.date}: ${d.count}`}</title>
              </rect>
            );
          })}
        </svg>
      </figure>
    </section>
  );
}
