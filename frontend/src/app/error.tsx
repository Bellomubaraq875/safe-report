"use client";

import { PageShell, primaryButton } from "@/components/ui";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <PageShell title="Something went wrong" intro="This page failed to load. Your data wasn't affected. Try again, or come back in a few minutes.">
      <div className="text-center">
        <button onClick={reset} className={primaryButton}>Try again</button>
      </div>
    </PageShell>
  );
}
