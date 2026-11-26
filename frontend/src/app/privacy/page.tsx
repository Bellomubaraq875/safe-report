import type { Metadata } from "next";
import { PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "What we store" };

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6">
    <h2 className="font-medium text-white">{title}</h2>
    <div className="mt-3 space-y-2 text-sm leading-relaxed text-zinc-400">{children}</div>
  </section>
);

export default function Privacy() {
  return (
    <PageShell badge="Privacy" title="What we store, and what we don't" intro="This page describes how the software is built. The organisation running this site is responsible for its own retention and legal policies.">
      <div className="space-y-4">
        <Section title="What is stored with your report">
          <ul className="list-disc space-y-1 pl-5">
            <li>The type, category, title and description you write.</li>
            <li>A location, only if you add one: the text you type and, if you choose, map coordinates.</li>
            <li>Photos you attach, re-saved without their hidden metadata.</li>
            <li>A random tracking code, status changes and any public updates staff post.</li>
          </ul>
        </Section>
        <Section title="What is not stored">
          <ul className="list-disc space-y-1 pl-5">
            <li>Your name, email, phone number or any account. Reporting doesn&apos;t use one.</li>
            <li>Your IP address, with your report or in the server&apos;s access logs.</li>
            <li>Cookies. Reporters get none. Only signed-in staff have a session cookie.</li>
          </ul>
        </Section>
        <Section title="What we can't promise">
          <ul className="list-disc space-y-1 pl-5">
            <li>The company that hosts this site, and your mobile or Wi-Fi provider, may see your connection even though we don&apos;t record it.</li>
            <li>Rate limiting counts requests per network address in memory only, to block spam. Counters are not saved to the database.</li>
            <li>What you write can identify you or others. Leave out details you wouldn&apos;t want traced back to you.</li>
          </ul>
        </Section>
        <Section title="Optional helpers">
          <ul className="list-disc space-y-1 pl-5">
            <li><strong className="text-zinc-200">Photo suggestions:</strong> if you press &ldquo;Suggest details from photo&rdquo;, that photo (metadata removed) is analysed by an AI service the site operator has enabled, which may be run by a third party. It&apos;s off unless you press the button.</li>
            <li><strong className="text-zinc-200">Location search:</strong> your search text is sent to OpenStreetMap&apos;s Nominatim through our server, so OpenStreetMap doesn&apos;t see your address.</li>
          </ul>
        </Section>
        <Section title="Who can see reports">
          <p>Only approved staff accounts. Evidence photos are not public links. They can only be opened by signed-in staff. Staff can see internal notes; you only see the updates marked public.</p>
        </Section>
      </div>
    </PageShell>
  );
}
