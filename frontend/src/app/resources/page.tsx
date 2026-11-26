import type { Metadata } from "next";
import { PageShell } from "@/components/ui";
import { EMERGENCY_NUMBER } from "@/lib/constants";

export const metadata: Metadata = { title: "Safety resources" };

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6">
    <h2 className="font-medium text-white">{title}</h2>
    <div className="mt-3 text-sm leading-relaxed text-zinc-400">{children}</div>
  </section>
);

export default function Resources() {
  return (
    <PageShell badge="Safety resources" title="Before and after you report">
      <div className="space-y-4">
        <section className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6">
          <h2 className="font-medium text-red-200">In an emergency, call first</h2>
          <p className="mt-3 text-sm leading-relaxed text-red-100/80">
            Dial <a href={`tel:${EMERGENCY_NUMBER}`} className="font-semibold underline">{EMERGENCY_NUMBER}</a> for fire, medical or police help. Reports sent through this site are
            reviewed by staff and may not be seen for some time. Local numbers can differ by state or service, so check the one for your area.
          </p>
        </section>

        <Card title="Stay safe while reporting">
          <ul className="list-disc space-y-2 pl-5">
            <li>Move to a safe place before you write or photograph anything. Don&apos;t confront anyone.</li>
            <li>Don&apos;t take photos if it would put you or others at risk.</li>
            <li>If you think you may be watched, consider using a private/incognito window and a device that isn&apos;t shared.</li>
          </ul>
        </Card>

        <Card title="What makes a report useful">
          <ul className="list-disc space-y-2 pl-5">
            <li><strong className="text-zinc-200">Where:</strong> street, landmark, or use the location button.</li>
            <li><strong className="text-zinc-200">When:</strong> now, today, or roughly how long ago.</li>
            <li><strong className="text-zinc-200">What:</strong> what happened, how many people, any vehicles or weapons.</li>
            <li><strong className="text-zinc-200">Is it still happening?</strong> Say so. It helps staff decide what to look at first.</li>
          </ul>
        </Card>

        <Card title="Protecting your anonymity">
          <ul className="list-disc space-y-2 pl-5">
            <li>Leave out your own name, phone number and anything only you would know.</li>
            <li>Keep your tracking code private. Anyone who has it can see the report&apos;s status.</li>
            <li>Don&apos;t share the code in group chats or screenshots.</li>
          </ul>
        </Card>
      </div>
    </PageShell>
  );
}
