"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { HotspotsPanel } from "@/components/dashboard/HotspotsPanel";
import { ReportDrawer } from "@/components/dashboard/ReportDrawer";
import { ReportList } from "@/components/dashboard/ReportList";
import { StatsCards } from "@/components/dashboard/StatsCards";
import { TeamPanel } from "@/components/dashboard/TeamPanel";
import { secondaryButton, Spinner } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

type Tab = "reports" | "hotspots" | "team";

export default function Dashboard() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("reports");
  const [openId, setOpenId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [roster, setRoster] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!loading && !user) router.replace("/auth/signin?next=/dashboard");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    api.get<{ items: { id: string; name: string; approved?: boolean }[] }>("/api/users").then((r) => setRoster(r.items.filter((u) => u.approved !== false))).catch(() => setRoster([]));
  }, [user]);

  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const closeDrawer = useCallback(() => setOpenId(null), []);

  if (loading || !user) {
    return <div className="flex min-h-[60vh] items-center justify-center"><Spinner className="h-10 w-10 text-sky-400" /></div>;
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "reports", label: "Reports" },
    { id: "hotspots", label: "Hotspots" },
    ...(user.role === "ADMIN" ? [{ id: "team" as const, label: "Team" }] : []),
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-white">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-400">Signed in as {user.name} · {user.role === "ADMIN" ? "Administrator" : "Moderator"}</p>
        </div>
        <button onClick={logout} className={secondaryButton}>Sign out</button>
      </header>

      <StatsCards version={version} />

      <div role="tablist" aria-label="Dashboard sections" className="flex gap-1 border-b border-zinc-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn("-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition", tab === t.id ? "border-sky-500 text-white" : "border-transparent text-zinc-500 hover:text-zinc-300")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "reports" && <ReportList version={version} onOpen={setOpenId} />}
        {tab === "hotspots" && <HotspotsPanel />}
        {tab === "team" && user.role === "ADMIN" && <TeamPanel me={user} />}
      </div>

      {openId && <ReportDrawer id={openId} me={user} roster={roster} onClose={closeDrawer} onChanged={changed} />}
    </div>
  );
}
