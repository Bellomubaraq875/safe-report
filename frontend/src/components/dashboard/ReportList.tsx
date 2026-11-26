"use client";

import { MapPin, Image as ImageIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api, ApiError, qs } from "@/lib/api";
import { CATEGORIES, CATEGORY_LABEL, PRIORITIES, REPORT_STATUSES, type Category, type Priority, type ReportStatus, type ReportType } from "@/lib/constants";
import type { ReportList as ReportListData } from "@/lib/types";
import { Alert, categoryLabel, EmergencyBadge, formatDateTime, inputClass, PriorityBadge, secondaryButton, Spinner, StatusBadge } from "../ui";

const sel = `${inputClass} !w-auto !py-2 text-sm`;

export function ReportList({ version, onOpen }: { version: number; onOpen: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [debouncedQ, setDebouncedQ] = useState("");
  const [status, setStatus] = useState<ReportStatus | "">("");
  const [type, setType] = useState<ReportType | "">("");
  const [category, setCategory] = useState<Category | "">("");
  const [priority, setPriority] = useState<Priority | "">("");
  const [assigned, setAssigned] = useState<"" | "me" | "unassigned">("");
  const [sort, setSort] = useState<"priority" | "newest" | "oldest">("priority");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ReportListData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(q), 350);
    return () => clearTimeout(t);
  }, [q]);

  // Any filter change goes back to page 1.
  useEffect(() => setPage(1), [debouncedQ, status, type, category, priority, assigned, sort]);

  useEffect(() => {
    const ctrl = new AbortController();
    setLoading(true);
    api
      .get<ReportListData>(`/api/reports${qs({ page, limit: 15, q: debouncedQ, status, type, category, priority, assigned, sort })}`, ctrl.signal)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e) => e.name !== "AbortError" && setError(e instanceof ApiError ? e.message : "Couldn't load reports."))
      .finally(() => !ctrl.signal.aborted && setLoading(false));
    return () => ctrl.abort();
  }, [page, debouncedQ, status, type, category, priority, assigned, sort, version]);

  return (
    <section aria-label="Reports" className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input type="search" aria-label="Search reports" placeholder="Search title, text, place or code…" value={q} onChange={(e) => setQ(e.target.value)} className={`${inputClass} !w-64 !py-2 text-sm`} />
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as ReportStatus | "")} className={sel}>
          <option value="">Any status</option>
          {REPORT_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
        </select>
        <select aria-label="Type" value={type} onChange={(e) => setType(e.target.value as ReportType | "")} className={sel}>
          <option value="">Any type</option>
          <option value="EMERGENCY">Emergency</option>
          <option value="NON_EMERGENCY">Non-emergency</option>
        </select>
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value as Category | "")} className={sel}>
          <option value="">Any category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
        </select>
        <select aria-label="Priority" value={priority} onChange={(e) => setPriority(e.target.value as Priority | "")} className={sel}>
          <option value="">Any priority</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>{p.toLowerCase()}</option>)}
        </select>
        <select aria-label="Assignee" value={assigned} onChange={(e) => setAssigned(e.target.value as "" | "me" | "unassigned")} className={sel}>
          <option value="">Anyone</option>
          <option value="me">Assigned to me</option>
          <option value="unassigned">Unassigned</option>
        </select>
        <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value as "priority" | "newest" | "oldest")} className={sel}>
          <option value="priority">Most urgent first</option>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
        </select>
        {loading && <Spinner className="h-4 w-4 text-sky-400" />}
      </div>

      {error && <Alert>{error}</Alert>}

      <ul className="space-y-3">
        {data?.items.map((r) => (
          <li key={r.id}>
            <button onClick={() => onOpen(r.id)} className="w-full rounded-2xl border border-white/5 bg-zinc-900/50 p-5 text-left transition hover:border-zinc-700 hover:bg-zinc-900">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="mr-1 font-medium text-white">{r.title}</h3>
                {r.type === "EMERGENCY" && <EmergencyBadge />}
                <PriorityBadge priority={r.priority} />
                <StatusBadge status={r.status} staff />
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{r.description}</p>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-500">
                <span>{categoryLabel(r.category)}</span>
                <span>{formatDateTime(r.createdAt)}</span>
                {r.locationText && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden />{r.locationText.slice(0, 60)}</span>}
                {r.evidenceCount > 0 && <span className="inline-flex items-center gap-1"><ImageIcon className="h-3 w-3" aria-hidden />{r.evidenceCount}</span>}
                <span>{r.assignedTo ? `Assigned to ${r.assignedTo.name}` : "Unassigned"}</span>
                <span className="font-mono">{r.trackingId}</span>
              </p>
            </button>
          </li>
        ))}
      </ul>

      {data && data.items.length === 0 && !loading && (
        <div className="rounded-2xl border border-white/5 bg-zinc-900/50 p-10 text-center text-sm text-zinc-500">
          {q || status || type || category || priority || assigned ? "No reports match these filters." : "No reports yet. New reports will appear here."}
        </div>
      )}

      {data && data.pages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button className={secondaryButton} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-sm text-zinc-500">Page {data.page} of {data.pages} · {data.total} reports</span>
          <button className={secondaryButton} disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </section>
  );
}
