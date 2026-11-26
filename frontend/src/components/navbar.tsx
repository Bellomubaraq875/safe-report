"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Menu, ShieldAlert, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";
import { EmergencyCall } from "./EmergencyCall";

const links = [
  { href: "/submit-report-page", label: "Report" },
  { href: "/track-report", label: "Track a report" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/resources", label: "Safety resources" },
  { href: "/contact", label: "Contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { user } = useAuth();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const staffLink = user ? { href: "/dashboard", label: "Dashboard" } : { href: "/auth/signin", label: "Staff sign in" };
  const item = (href: string) => cn("text-sm transition-colors hover:text-white", pathname === href ? "text-white" : "text-zinc-400");

  return (
    <header className="fixed left-0 top-0 z-50 w-full border-b border-white/5 bg-black/70 text-white backdrop-blur-xl">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-blue-600">
            <ShieldAlert className="h-5 w-5" aria-hidden />
          </span>
          <span className="whitespace-nowrap text-lg font-semibold">Safe Report</span>
        </Link>

        <div className="hidden items-center gap-6 lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={item(l.href)} aria-current={pathname === l.href ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <Link href={staffLink.href} className={cn(item(staffLink.href), "hidden lg:inline")}>
            {staffLink.label}
          </Link>
          <EmergencyCall className="hidden md:flex" />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="p-2 text-white lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </nav>

      {open && (
        <div id="mobile-menu" className="fixed inset-x-0 top-16 bottom-0 overflow-y-auto bg-black px-6 py-6 lg:hidden">
          <ul className="flex flex-col gap-1 text-lg">
            {[...links, staffLink].map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={cn("block rounded-lg px-3 py-3 hover:bg-zinc-900", pathname === l.href ? "text-white" : "text-zinc-300")}>
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <EmergencyCall className="mt-6 w-full justify-center" />
        </div>
      )}
    </header>
  );
}
