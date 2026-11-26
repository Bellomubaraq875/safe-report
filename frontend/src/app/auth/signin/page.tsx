"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Field, inputClass, primaryButton, Spinner } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard"); // same-site paths only
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <Field label="Email address" htmlFor="email">
        <input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
      </Field>
      {error && <Alert>{error}</Alert>}
      <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
        {busy ? <Spinner className="h-4 w-4" /> : "Sign in"}
      </button>
    </form>
  );
}

export default function SignInPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-center text-3xl font-bold text-white">Staff sign in</h1>
        <p className="mt-2 text-center text-sm text-zinc-400">For authorised team members who review reports.</p>
        <div className="mt-8 rounded-2xl border border-white/5 bg-zinc-900/50 p-8">
          <Suspense fallback={<div className="h-40" />}>
            <SignInForm />
          </Suspense>
          <p className="mt-6 text-center text-sm text-zinc-400">
            Need access? <Link href="/auth/signup" className="text-sky-400 hover:underline">Request an account</Link>
          </p>
        </div>
        <p className="mt-6 text-center text-xs text-zinc-600">Making a report? You don&apos;t need to sign in. <Link href="/submit-report-page" className="underline">Go to the report form</Link>.</p>
      </div>
    </div>
  );
}
