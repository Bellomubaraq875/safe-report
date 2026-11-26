import { cn } from "@/lib/utils";
import { CATEGORY_LABEL, PRIORITY_STYLE, PUBLIC_STATUS_LABEL, STATUS_STYLE, type Category, type Priority, type ReportStatus } from "@/lib/constants";

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cn("h-5 w-5 animate-spin", className)} viewBox="0 0 24 24" fill="none" role="status" aria-label="Loading">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

const pill = "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

export const StatusBadge = ({ status, staff = false }: { status: ReportStatus; staff?: boolean }) => (
  <span className={cn(pill, STATUS_STYLE[status])}>{staff ? status.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()) : PUBLIC_STATUS_LABEL[status]}</span>
);

export const PriorityBadge = ({ priority }: { priority: Priority }) => (
  <span className={cn(pill, PRIORITY_STYLE[priority])}>{priority.charAt(0) + priority.slice(1).toLowerCase()}</span>
);

export const EmergencyBadge = () => <span className={cn(pill, "border-red-500/30 bg-red-500/10 text-red-400")}>Emergency</span>;

export const categoryLabel = (c: Category | string) => CATEGORY_LABEL[c as Category] ?? c;

export function Alert({ tone = "error", children }: { tone?: "error" | "info" | "success"; children: React.ReactNode }) {
  const tones = {
    error: "border-red-500/20 bg-red-500/10 text-red-300",
    info: "border-sky-500/20 bg-sky-500/10 text-sky-200",
    success: "border-emerald-500/20 bg-emerald-500/10 text-emerald-300",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={cn("rounded-xl border p-4 text-sm", tones[tone])}>
      {children}
    </div>
  );
}

export const inputClass =
  "w-full rounded-xl border border-zinc-800 bg-zinc-900/50 px-4 py-3 text-white placeholder-zinc-500 transition-colors focus:border-sky-500/40 focus:outline-none focus:ring-2 focus:ring-sky-500/30 disabled:opacity-50";

export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 px-5 py-3 text-sm font-medium text-white shadow-lg transition hover:from-sky-400 hover:to-blue-500 disabled:cursor-not-allowed disabled:opacity-50";

export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-700 hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50";

export function Field({ label, error, hint, htmlFor, children }: { label: string; error?: string; hint?: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-2 block text-sm font-medium text-zinc-300">
        {label}
      </label>
      {children}
      {hint && !error && <p className="mt-1.5 text-xs text-zinc-500">{hint}</p>}
      {error && (
        <p className="mt-1.5 text-xs text-red-400" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function PageShell({ badge, title, intro, children, wide = false }: { badge?: string; title: string; intro?: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="px-6 pb-24 pt-16">
      <div className={cn("mx-auto", wide ? "max-w-5xl" : "max-w-3xl")}>
        <header className="text-center">
          {badge && <div className="inline-flex h-9 items-center rounded-full border border-sky-500/20 bg-sky-500/10 px-4 text-sm text-sky-400">{badge}</div>}
          <h1 className="mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl">{title}</h1>
          {intro && <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-zinc-400">{intro}</p>}
        </header>
        <div className="mt-12">{children}</div>
      </div>
    </div>
  );
}

export const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
