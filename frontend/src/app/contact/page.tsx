import type { Metadata } from "next";
import { Alert, PageShell } from "@/components/ui";

export const metadata: Metadata = { title: "Contact" };

export default function Contact() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return (
    <PageShell badge="Contact" title="Questions about the service" intro="For questions about how Safe Report works, or to report a problem with the website itself.">
      <div className="space-y-4">
        <Alert tone="info">
          Please don&apos;t use email to report a crime. Email isn&apos;t anonymous. Use the <a className="underline" href="/submit-report-page">report form</a> instead.
        </Alert>
        <div className="rounded-2xl border border-white/5 bg-zinc-900/50 p-6 text-sm text-zinc-400">
          {email ? (
            <p>
              Email us at <a href={`mailto:${email}`} className="text-sky-400 hover:underline">{email}</a>.
            </p>
          ) : (
            <p>Contact details haven&apos;t been set up for this site yet.</p>
          )}
        </div>
      </div>
    </PageShell>
  );
}
