"use client";

import { useState } from "react";
import { ReportForm } from "./ReportForm";
import { ReportSubmitted } from "./ReportSubmitted";

export function ReportWizard() {
  const [trackingId, setTrackingId] = useState<string | null>(null);
  // `key` resets the whole form (including uploaded photos) when someone files a second report.
  const [round, setRound] = useState(0);

  if (trackingId) {
    return (
      <ReportSubmitted
        trackingId={trackingId}
        onAnother={() => {
          setTrackingId(null);
          setRound((r) => r + 1);
          window.scrollTo({ top: 0 });
        }}
      />
    );
  }
  return <ReportForm key={round} onSubmitted={setTrackingId} />;
}
