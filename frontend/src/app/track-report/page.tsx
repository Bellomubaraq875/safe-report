import type { Metadata } from "next";
import { ReportTracker } from "@/components/report/ReportTracker";
import { PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Track a report" };

export default function TrackReportPage() {
  return (
    <PageShell badge="Track a report" title="Check on your report" intro="Enter the tracking code you got after sending your report.">
      <ReportTracker />
    </PageShell>
  );
}
