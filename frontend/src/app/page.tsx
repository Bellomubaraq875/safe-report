import { EyeOff, ImageOff, KeyRound } from "lucide-react";
import Link from "next/link";
import { EMERGENCY_NUMBER } from "@/lib/constants";

const features = [
  { icon: EyeOff, title: "No account, no name", body: "You never sign up or give personal details. We don't store IP addresses with your report." },
  { icon: ImageOff, title: "Photo details removed", body: "Location, device and time data hidden inside photos is stripped before anything is saved." },
  { icon: KeyRound, title: "Follow up with a code", body: "You get a private tracking code. Use it to see when your report is received, picked up and resolved." },
];

export default function Home() {
  return (
    <div className="px-6 pb-24 pt-20">
      <div className="mx-auto max-w-5xl">
        <section className="flex flex-col items-center text-center">
          <h1 className="max-w-3xl text-5xl font-bold leading-tight tracking-tight text-white sm:text-6xl">
            Report what you saw.
            <span className="block bg-gradient-to-r from-sky-400 to-blue-500 bg-clip-text text-transparent">Keep your name out of it.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-400">
            Describe an incident, add photos and a location if you can, and send it to the team that reviews reports. No account needed.
          </p>
          <div className="mt-10 flex flex-col gap-4 sm:flex-row">
            <Link href="/submit-report-page" className="flex h-12 items-center justify-center rounded-xl bg-sky-600 px-8 text-sm font-medium text-white transition hover:bg-sky-500">
              Report an incident
            </Link>
            <Link href="/track-report" className="flex h-12 items-center justify-center rounded-xl border border-zinc-700 px-8 text-sm font-medium text-zinc-200 transition hover:bg-zinc-900">
              Track a report
            </Link>
          </div>
          <p className="mt-8 max-w-xl rounded-xl border border-red-500/20 bg-red-500/5 px-5 py-3 text-sm leading-relaxed text-red-200">
            Someone in immediate danger? Call{" "}
            <a href={`tel:${EMERGENCY_NUMBER}`} className="font-semibold underline">
              {EMERGENCY_NUMBER}
            </a>{" "}
            first. Reports sent here are reviewed by staff and are not answered instantly.
          </p>
        </section>

        <section className="mt-28 grid gap-6 sm:grid-cols-3" aria-label="Privacy features">
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl bg-zinc-900 p-8">
              <div className="mb-5 inline-flex rounded-xl bg-sky-500/10 p-3">
                <Icon className="h-6 w-6 text-sky-400" aria-hidden />
              </div>
              <h2 className="mb-3 text-lg font-medium text-white">{title}</h2>
              <p className="text-sm leading-relaxed text-zinc-400">{body}</p>
            </div>
          ))}
        </section>

        <p className="mt-16 text-center text-sm text-zinc-500">
          Wondering what is and isn&apos;t kept? Read{" "}
          <Link href="/privacy" className="text-sky-400 hover:underline">what we store</Link> and{" "}
          <Link href="/how-it-works" className="text-sky-400 hover:underline">how a report is handled</Link>.
        </p>
      </div>
    </div>
  );
}
