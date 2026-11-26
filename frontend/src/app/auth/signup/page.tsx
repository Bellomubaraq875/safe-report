"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Field, inputClass, primaryButton, Spinner } from "@/components/ui";
import { api, ApiError } from "@/lib/api";

export default function SignUpPage() {
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password !== form.confirm) return setErrors({ confirm: "Passwords don't match." });
    setErrors({});
    setBusy(true);
    try {
      const r = await api.post<{ message: string }>("/api/auth/register", { name: form.name, email: form.email, password: form.password });
      setDone(r.message);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        setError(err.message);
      } else setError("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-center text-3xl font-bold text-white">Request staff access</h1>
        <p className="mt-2 text-center text-sm text-zinc-400">An administrator must approve your account before you can sign in.</p>
        <div className="mt-8 rounded-2xl border border-white/5 bg-zinc-900/50 p-8">
          {done ? (
            <div className="space-y-5 text-center">
              <Alert tone="success">{done}</Alert>
              <Link href="/auth/signin" className="text-sm text-sky-400 hover:underline">Back to sign in</Link>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-5" noValidate>
              <Field label="Full name" htmlFor="name" error={errors.name}>
                <input id="name" autoComplete="name" required value={form.name} onChange={set("name")} className={inputClass} />
              </Field>
              <Field label="Email address" htmlFor="email" error={errors.email}>
                <input id="email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} className={inputClass} />
              </Field>
              <Field label="Password" htmlFor="password" error={errors.password} hint="At least 10 characters.">
                <input id="password" type="password" autoComplete="new-password" required value={form.password} onChange={set("password")} className={inputClass} />
              </Field>
              <Field label="Confirm password" htmlFor="confirm" error={errors.confirm}>
                <input id="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={set("confirm")} className={inputClass} />
              </Field>
              {error && !Object.keys(errors).length && <Alert>{error}</Alert>}
              <button type="submit" disabled={busy} className={`${primaryButton} w-full`}>
                {busy ? <Spinner className="h-4 w-4" /> : "Request access"}
              </button>
              <p className="text-center text-sm text-zinc-400">
                Already approved? <Link href="/auth/signin" className="text-sky-400 hover:underline">Sign in</Link>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
