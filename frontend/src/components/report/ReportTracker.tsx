"use client";

import { Check, Search } from "lucide-react";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import { PUBLIC_STATUS_LABEL, type ReportStatus } from "@/lib/constants";
import type { TrackResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Alert, categoryLabel, EmergencyBadge, formatDateTime, inputClass, primaryButton, Spinner, StatusBadge } from "../ui";

const STEPS: { key: ReportStatus; label: string }[] = [
  { key: "PENDING", label: "Received" },
  { key: "IN_PROGRESS", label: "In progress" },
  { key: "RESOLVED", label: "Resolved" },
];

function Progress({ status }: { status: ReportStatus }) {
  if (status === "DISMISSED") {
    return <p className="rounded-xl bg-zinc-800/60 p-4 text-sm text-zinc-300">This report was reviewed and closed without further action.</p>;
  }
  const current = STEPS.findIndex((s) => s.key === status);
  return (
    <ol className="flex items-center" aria-label="Progress">
      {STEPS.map((s, i) => (
        <li key={s.key} className={cn("flex items-center", i < STEPS.length - 1 && "flex-1")} aria-current={i === current ? "step" : undefined}>
          <span className="flex flex-col items-center gap-1.5">
            <span className={cn("flex h-8 w-8 items-center justify-center rounded-full border text-xs", i <= current ? "border-sky-500 bg-sky-500/20 text-sky-300" : "border-zinc-700 text-zinc-600")}>
              {i < current || (i === current && status === "RESOLVED") ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn("text-xs", i <= current ? "text-zinc-200" : "text-zinc-600")}>{s.label}</span>
          </span>
          {i < STEPS.length - 1 && <span className={cn("mx-2 mb-5 h-px flex-1", i < current ? "bg-sky-500/60" : "bg-zinc-800")} />}
        </li>
      ))}
    </ol>
  );
}

export function ReportTracker() {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (!code.trim()) return setError("Enter the tracking code you were given.");
    setLoading(true);
    try {
      // POST so the code never appears in a URL, browser history or server logs.
      setResult(await api.post<TrackResult>("/api/reports/track", { trackingId: code }));
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 404
          ? "We couldn't find a report with that code. Check it and try again."
          : err instanceof ApiError
            ? err.message
            : "Something went wrong. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onSubmit} className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6" noValidate>
        <label htmlFor="code" className="mb-2 block text-sm font-medium text-zinc-300">Tracking code</label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="SR-XXXX-XXXX-XXXX-XXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className={cn(inputClass, "font-mono tracking-wide")}
          />
          <button type="submit" disabled={loading} className={cn(primaryButton, "sm:w-40")}>
            {loading ? <Spinner className="h-4 w-4" /> : <Search className="h-4 w-4" aria-hidden />} Check status
          </button>
        </div>
        <p className="mt-2 text-xs text-zinc-500">Capital letters and dashes don&apos;t matter.</p>
      </form>

      {error && <Alert>{error}</Alert>}

      {result && (
        <section className="space-y-6 rounded-2xl border border-white/5 bg-zinc-900/50 p-6" aria-live="polite">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-white">{result.title}</h2>
              <p className="mt-1 text-sm text-zinc-400">
                {categoryLabel(result.category)}
                {result.locationText ? ` · ${result.locationText}` : ""}
              </p>
            </div>
            <div className="flex gap-2">
              {result.type === "EMERGENCY" && <EmergencyBadge />}
              <StatusBadge status={result.status} />
            </div>
          </div>

          <Progress status={result.status} />

          <div>
            <h3 className="mb-3 text-sm font-medium text-zinc-300">Updates</h3>
            <ul className="space-y-4 border-l border-zinc-800 pl-5">
              {[...result.timeline].reverse().map((t, i) => (
                <li key={i} className="relative">
                  <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-sky-500" aria-hidden />
                  <p className="text-sm text-zinc-200">{t.message}</p>
                  <p className="text-xs text-zinc-500">
                    {t.status ? `${PUBLIC_STATUS_LABEL[t.status]} · ` : ""}
                    {formatDateTime(t.at)}
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-zinc-500">Last updated {formatDateTime(result.updatedAt)}. Staff review reports in order of urgency, so some updates take time.</p>
        </section>
      )}
    </div>
  );
}
