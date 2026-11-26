"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { StaffUser } from "@/lib/types";
import { Alert, formatDateTime, inputClass, secondaryButton, Spinner } from "../ui";

export function TeamPanel({ me }: { me: StaffUser }) {
  const [users, setUsers] = useState<StaffUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => {
    api.get<{ items: StaffUser[] }>("/api/users").then((r) => setUsers(r.items)).catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the team."));
  }, []);
  useEffect(load, [load]);

  async function act(id: string, fn: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That didn't work.");
    } finally {
      setBusyId(null);
    }
  }

  if (!users) return <div className="flex justify-center py-10">{error ? <Alert>{error}</Alert> : <Spinner className="h-6 w-6 text-sky-400" />}</div>;
  const pending = users.filter((u) => !u.approved);

  return (
    <section className="space-y-4" aria-label="Team">
      {error && <Alert>{error}</Alert>}
      {pending.length > 0 && <Alert tone="info">{pending.length} {pending.length === 1 ? "person is" : "people are"} waiting for approval.</Alert>}
      <ul className="space-y-3">
        {users.map((u) => {
          const self = u.id === me.id;
          return (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/5 bg-zinc-900/50 p-5">
              <div>
                <p className="font-medium text-white">{u.name}{self && <span className="ml-2 text-xs text-zinc-500">(you)</span>}</p>
                <p className="text-sm text-zinc-400">{u.email}</p>
                <p className="text-xs text-zinc-600">Joined {u.createdAt ? formatDateTime(u.createdAt) : "–"} · {u.lastLoginAt ? `last sign-in ${formatDateTime(u.lastLoginAt)}` : "never signed in"}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!u.approved && <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs text-amber-300">Waiting for approval</span>}
                <select
                  aria-label={`Role for ${u.name}`}
                  value={u.role}
                  disabled={self || busyId === u.id}
                  onChange={(e) => act(u.id, () => api.patch(`/api/users/${u.id}`, { role: e.target.value }))}
                  className={`${inputClass} !w-auto !py-2 text-sm`}
                >
                  <option value="MODERATOR">Moderator</option>
                  <option value="ADMIN">Admin</option>
                </select>
                {!self && (
                  <>
                    <button className={secondaryButton} disabled={busyId === u.id} onClick={() => act(u.id, () => api.patch(`/api/users/${u.id}`, { approved: !u.approved }))}>
                      {u.approved ? "Revoke access" : "Approve"}
                    </button>
                    <button
                      className={`${secondaryButton} !text-red-400`}
                      disabled={busyId === u.id}
                      onClick={() => confirm(`Remove ${u.name}? Their assigned reports become unassigned.`) && act(u.id, () => api.del(`/api/users/${u.id}`))}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
