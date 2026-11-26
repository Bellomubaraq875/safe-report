import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { ReportWizard } from "@/components/report/ReportWizard";
import { EMERGENCY_NUMBER } from "@/lib/constants";

export const metadata: Metadata = { title: "Report an incident" };

export default function SubmitReport() {
  return (
    <PageShell badge="No account needed" title="Report an incident" intro="Share what you know. You decide how much detail to give.">
      <p className="mb-6 rounded-xl border border-red-500/20 bg-red-500/5 px-5 py-3 text-center text-sm text-red-200">
        In immediate danger? Call{" "}
        <a href={`tel:${EMERGENCY_NUMBER}`} className="font-semibold underline">{EMERGENCY_NUMBER}</a> first.
      </p>
      <div className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6 sm:p-8">
        <ReportWizard />
      </div>
    </PageShell>
  );
}
