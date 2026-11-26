import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  { title: "You send a report", body: "Choose whether it's an emergency, describe what happened, and add photos or a location if you can. Nothing identifying is required." },
  { title: "Your photos are cleaned", body: "Photos are re-saved without their hidden metadata (GPS position, phone model, timestamps) before they are stored." },
  { title: "It's sorted by urgency", body: "A simple rules-based check reads the text and suggests a priority so the most urgent reports are seen first. It only orders the queue. A person reviews every report, and nothing is rejected automatically." },
  { title: "Staff review and update it", body: "Authorised staff open the report, assign it, and change its status. They can add short public updates that you'll see when you track the report." },
  { title: "You follow progress with your code", body: "After sending, you get a private tracking code. Enter it on the Track page to see the status and any updates. Keep it somewhere safe: it can't be recovered." },
];

export default function HowItWorks() {
  return (
    <PageShell badge="How it works" title="What happens to your report" intro="Plain answers, including what this service can't do.">
      <ol className="space-y-4">
        {steps.map((s, i) => (
          <li key={s.title} className="flex gap-5 rounded-2xl border border-white/5 bg-zinc-900/50 p-6">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-500/10 text-sm font-semibold text-sky-400" aria-hidden>{i + 1}</span>
            <div>
              <h2 className="font-medium text-white">{s.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-zinc-400">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <section className="mt-12 rounded-2xl border border-amber-500/20 bg-amber-500/5 p-6">
        <h2 className="font-medium text-amber-200">What to keep in mind</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-amber-100/80">
          <li>This is not an emergency line. If someone is in danger right now, call the emergency number first.</li>
          <li>Staff can only send you short status updates. There is no private chat, because we don&apos;t know who you are.</li>
          <li>Anonymity depends partly on you. What you write, the photos you attach and the location you share can reveal who you are.</li>
          <li>Your internet provider or network can see that you visited this site, even though we don&apos;t store your address with your report.</li>
        </ul>
      </section>

      <div className="mt-10 text-center">
        <Link href="/privacy" className="text-sky-400 hover:underline">Read the full privacy details</Link>
      </div>
    </PageShell>
  );
}
