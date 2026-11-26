"use client";

import { ExternalLink, MapPin, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, PRIORITIES, REPORT_STATUSES, type Priority, type ReportStatus } from "@/lib/constants";
import type { ReportDetail, StaffUser } from "@/lib/types";
import { Alert, categoryLabel, EmergencyBadge, formatDateTime, inputClass, PriorityBadge, primaryButton, secondaryButton, Spinner, StatusBadge } from "../ui";

interface Props {
  id: string;
  me: StaffUser;
  roster: { id: string; name: string }[];
  onClose: () => void;
  onChanged: () => void;
}

const osmLink = (lat: number, lng: number) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=17/${lat}/${lng}`;

export function ReportDrawer({ id, me, roster, onClose, onChanged }: Props) {
  const [r, setR] = useState<ReportDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [note, setNote] = useState("");
  const [notePublic, setNotePublic] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setR(null);
    setError(null);
    api.get<ReportDetail>(`/api/reports/${id}`).then(setR).catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load this report."));
  }, [id]);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && (lightbox ? setLightbox(null) : onClose());
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose, lightbox]);

  const run = useCallback(
    async (fn: () => Promise<ReportDetail | void>, after?: () => void) => {
      setBusy(true);
      setError(null);
      try {
        const next = await fn();
        if (next) setR(next);
        after?.();
        onChanged();
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "That didn't work. Please try again.");
      } finally {
        setBusy(false);
      }
    },
    [onChanged],
  );

  const patch = (body: object, after?: () => void) => run(() => api.patch<ReportDetail>(`/api/reports/${id}`, body), after);

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Report details">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden />
      <aside className="absolute right-0 top-0 flex h-full w-full max-w-2xl flex-col overflow-y-auto border-l border-zinc-800 bg-zinc-950 shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-zinc-800 bg-zinc-950/95 px-6 py-4 backdrop-blur">
          <h2 className="font-semibold text-white">Report details</h2>
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        {!r && !error && <div className="flex flex-1 items-center justify-center"><Spinner className="h-8 w-8 text-sky-400" /></div>}
        {!r && error && <div className="p-6"><Alert>{error}</Alert></div>}

        {r && (
          <div className="space-y-8 p-6">
            {error && <Alert>{error}</Alert>}

            <header>
              <div className="flex flex-wrap items-center gap-2">
                {r.type === "EMERGENCY" && <EmergencyBadge />}
                <PriorityBadge priority={r.priority} />
                <StatusBadge status={r.status} staff />
              </div>
              <h3 className="mt-3 text-xl font-semibold text-white">{r.title}</h3>
              <p className="mt-1 text-sm text-zinc-500">
                {categoryLabel(r.category)} · received {formatDateTime(r.createdAt)} · <span className="font-mono">{r.trackingId}</span>
              </p>
            </header>

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{r.description}</p>

            {(r.locationText || r.location) && (
              <div className="rounded-xl border border-zinc-800 p-4 text-sm">
                <p className="flex items-start gap-2 text-zinc-300"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden />{r.locationText ?? "Map position only"}</p>
                {r.location && (
                  <a href={osmLink(r.location.lat, r.location.lng)} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-sky-400 hover:underline">
                    Open on map ({r.location.lat.toFixed(5)}, {r.location.lng.toFixed(5)}) <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                )}
              </div>
            )}

            {r.evidence.length > 0 && (
              <div>
                <h4 className="mb-3 text-sm font-medium text-zinc-300">Photos</h4>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {r.evidence.map((e) => (
                    <li key={e.filename}>
                      <button onClick={() => setLightbox(e.url)} className="block w-full overflow-hidden rounded-xl border border-zinc-800">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={e.url} alt="Evidence photo" loading="lazy" className="h-28 w-full object-cover" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {r.triage && (
              <div className="rounded-xl border border-zinc-800 p-4">
                <h4 className="text-sm font-medium text-zinc-300">
                  Why this priority <span className="font-normal text-zinc-500">· score {r.triage.score ?? "–"}/100 · {r.triage.source === "ai-service" ? "automatic" : "basic (analysis offline)"}</span>
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-zinc-400">
                  {r.triage.reasons.map((x) => <li key={x}>{x}</li>)}
                </ul>
                {r.triage.suggestedCategory && r.triage.suggestedCategory !== r.category && (
                  <p className="mt-2 text-xs text-amber-300">The text may fit &ldquo;{CATEGORY_LABEL[r.triage.suggestedCategory]}&rdquo; better than the category chosen.</p>
                )}
                <p className="mt-2 text-xs text-zinc-600">Automatic priority only orders the queue. Change it if you disagree.</p>
              </div>
            )}

            <fieldset disabled={busy} className="space-y-5 rounded-xl border border-zinc-800 p-4">
              <legend className="px-2 text-sm font-medium text-zinc-300">Handle this report</legend>
              <div className="grid gap-4 sm:grid-cols-3">
                <label className="text-xs text-zinc-500">Status
                  <select value={r.status} onChange={(e) => patch({ status: e.target.value as ReportStatus, message: statusMsg.trim() || undefined }, () => setStatusMsg(""))} className={`${inputClass} mt-1 !py-2 text-sm`}>
                    {REPORT_STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ").toLowerCase()}</option>)}
                  </select>
                </label>
                <label className="text-xs text-zinc-500">Priority
                  <select value={r.priority} onChange={(e) => patch({ priority: e.target.value as Priority })} className={`${inputClass} mt-1 !py-2 text-sm`}>
                    {PRIORITIES.map((p) => <option key={p} value={p}>{p.toLowerCase()}</option>)}
                  </select>
                </label>
                <label className="text-xs text-zinc-500">Assigned to
                  <select value={r.assignedTo?.id ?? ""} onChange={(e) => patch({ assignedTo: e.target.value || null })} className={`${inputClass} mt-1 !py-2 text-sm`}>
                    <option value="">Unassigned</option>
                    {roster.map((u) => <option key={u.id} value={u.id}>{u.name}{u.id === me.id ? " (me)" : ""}</option>)}
                  </select>
                </label>
              </div>
              <label className="block text-xs text-zinc-500">Message shown to the reporter with the next status change (optional)
                <input value={statusMsg} onChange={(e) => setStatusMsg(e.target.value)} maxLength={1000} placeholder="e.g. Officers have been sent to the location." className={`${inputClass} mt-1 !py-2 text-sm`} />
              </label>
            </fieldset>

            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                if (!note.trim()) return;
                void run(() => api.post<ReportDetail>(`/api/reports/${id}/notes`, { message: note.trim(), isPublic: notePublic }), () => {
                  setNote("");
                  setNotePublic(false);
                });
              }}
            >
              <label htmlFor="note" className="text-sm font-medium text-zinc-300">Add a note</label>
              <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} className={inputClass} />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-sm text-zinc-400">
                  <input type="checkbox" checked={notePublic} onChange={(e) => setNotePublic(e.target.checked)} className="h-4 w-4 accent-sky-500" />
                  Show to the reporter on the tracking page
                </label>
                <button type="submit" disabled={busy || !note.trim()} className={primaryButton}>{busy ? <Spinner className="h-4 w-4" /> : "Add note"}</button>
              </div>
            </form>

            <div>
              <h4 className="mb-3 text-sm font-medium text-zinc-300">History</h4>
              <ul className="space-y-3 border-l border-zinc-800 pl-5">
                {[...r.events].reverse().map((e) => (
                  <li key={e.id} className="relative text-sm">
                    <span className={`absolute -left-[25px] top-1.5 h-2 w-2 rounded-full ${e.isPublic ? "bg-sky-500" : "bg-zinc-600"}`} aria-hidden />
                    <p className="text-zinc-200">{e.message}</p>
                    <p className="text-xs text-zinc-500">{formatDateTime(e.at)}{e.byName ? ` · ${e.byName}` : ""} · {e.isPublic ? "visible to reporter" : "staff only"}</p>
                  </li>
                ))}
              </ul>
            </div>

            {me.role === "ADMIN" && (
              <div className="border-t border-zinc-800 pt-6">
                <button
                  className={`${secondaryButton} !border-red-500/30 !text-red-400 hover:!bg-red-500/10`}
                  disabled={busy}
                  onClick={() => {
                    if (!confirm("Delete this report and its photos permanently? This can't be undone.")) return;
                    void run(async () => { await api.del(`/api/reports/${id}`); }, onClose);
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden /> Delete report
                </button>
              </div>
            )}
          </div>
        )}
      </aside>

      {lightbox && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)} role="dialog" aria-label="Photo preview">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Evidence photo, full size" className="max-h-full max-w-full rounded-lg" />
        </div>
      )}
    </div>
  );
}
