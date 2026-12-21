"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const email = String(new FormData(e.currentTarget).get("email"));
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setPending(false);
    if (error) return setError(error.message ?? "Please try again.");
    setSent(true);
  }

  if (sent) return <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">If that email has an account, a reset link is on its way.</p>;
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="label" htmlFor="fp-email">Email</label>
      <input id="fp-email" name="email" type="email" required autoComplete="email" className="field" />
      {error && <p role="alert" className="text-sm text-brand-dark">{error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Sending…" : "Send reset link"}</Button>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!token) return <p className="text-sm">This link is invalid or expired. <Link href="/forgot-password" className="font-semibold text-brand">Request a new one</Link>.</p>;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    const { error } = await authClient.resetPassword({ newPassword, token: token! });
    setPending(false);
    if (error) return setError(error.message ?? "This link may have expired.");
    router.push("/login?reset=1");
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="label" htmlFor="rp-password">New password</label>
      <input id="rp-password" name="password" type="password" required minLength={8} autoComplete="new-password" className="field" />
      {error && <p role="alert" className="text-sm text-brand-dark">{error}</p>}
      <Button type="submit" disabled={pending} className="w-full">{pending ? "Saving…" : "Set new password"}</Button>
    </form>
  );
}
