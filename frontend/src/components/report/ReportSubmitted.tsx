"use client";

import { Check, Copy, Download } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { primaryButton, secondaryButton } from "../ui";

export function ReportSubmitted({ trackingId, onAnother }: { trackingId: string; onAnother: () => void }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard blocked: the code is on screen and can be selected by hand */
    }
  }

  function download() {
    const blob = new Blob([`Safe Report tracking code\n\n${trackingId}\n\nKeep this private. Anyone with it can see your report's status.\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "safe-report-code.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 text-center" aria-live="polite">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/10">
        <Check className="h-9 w-9 text-emerald-400" aria-hidden />
      </div>
      <div>
        <h2 className="text-xl font-semibold text-white">Report received</h2>
        <p className="mt-2 text-sm text-zinc-400">Staff will review it. Save your tracking code now. It&apos;s the only way to check progress.</p>
      </div>

      <div className="mx-auto max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
        <p className="text-xs uppercase tracking-wide text-zinc-500">Your tracking code</p>
        <p className="mt-2 select-all break-all font-mono text-2xl tracking-wider text-sky-400" data-testid="tracking-id">{trackingId}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button onClick={copy} className={secondaryButton}>
            {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />} {copied ? "Copied" : "Copy"}
          </button>
          <button onClick={download} className={secondaryButton}>
            <Download className="h-4 w-4" /> Save as file
          </button>
        </div>
        <p className="mt-5 text-xs leading-relaxed text-amber-300/90">We can&apos;t recover this code if you lose it, and we don&apos;t know who you are. Keep it private. Anyone who has it can see the report&apos;s status.</p>
      </div>

      <div className="flex flex-wrap justify-center gap-3">
        <Link href="/track-report" className={primaryButton}>Go to tracking</Link>
        <button onClick={onAnother} className={secondaryButton}>Send another report</button>
      </div>
    </div>
  );
}
