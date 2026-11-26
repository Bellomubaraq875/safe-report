import Link from "next/link";
import { EMERGENCY_NUMBER } from "@/lib/constants";

export default function Footer() {
  return (
    <footer className="border-t border-white/5 px-6 py-10 text-sm text-zinc-500">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-md leading-relaxed">
          Safe Report is not an emergency service. If someone is in immediate danger, call{" "}
          <a href={`tel:${EMERGENCY_NUMBER}`} className="font-medium text-red-400 hover:underline">
            {EMERGENCY_NUMBER}
          </a>{" "}
          first.
        </p>
        <ul className="flex flex-wrap gap-x-6 gap-y-2">
          <li><Link href="/privacy" className="hover:text-white">Privacy</Link></li>
          <li><Link href="/how-it-works" className="hover:text-white">How it works</Link></li>
          <li><Link href="/resources" className="hover:text-white">Safety resources</Link></li>
          <li><Link href="/contact" className="hover:text-white">Contact</Link></li>
        </ul>
      </div>
    </footer>
  );
}
