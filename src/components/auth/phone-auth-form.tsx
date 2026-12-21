"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";
import { normalizePhone } from "@/lib/auth/phone";

const inputClass =
  "h-12 w-full rounded-xl border border-line bg-white px-4 text-sm outline-none transition placeholder:text-muted/60 focus:border-brand focus:ring-2 focus:ring-brand/20";

/**
 * Mobile OTP. "signin" signs in, creating the account on first use. "link" adds or changes the
 * phone number of the signed-in account.
 */
export function PhoneAuthForm({ callbackURL = "/account", mode = "signin", onDone }: { callbackURL?: string; mode?: "signin" | "link"; onDone?: () => void }) {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode(e?: FormEvent) {
    e?.preventDefault();
    const n = normalizePhone(phone);
    if (!n) return setError("Enter a valid mobile number, e.g. 07700 900123.");
    setError(null);
    setPending(true);
    const { error } = await authClient.phoneNumber.sendOtp({ phoneNumber: n });
    setPending(false);
    if (error) return setError(error.message ?? "Couldn't send the code. Try again in a minute.");
    setSentTo(n);
  }

  async function verify(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").trim();
    setError(null);
    setPending(true);
    const { error } = await authClient.phoneNumber.verify({
      phoneNumber: sentTo!,
      code,
      ...(mode === "link" ? { updatePhoneNumber: true, disableSession: true } : {}),
    });
    setPending(false);
    if (error) return setError(error.message ?? "That code didn't work.");
    if (onDone) {
      onDone();
      router.refresh();
    } else {
      // A full load: /welcome picks the page for this account's role.
      window.location.assign(callbackURL);
    }
  }

  if (!sentTo) {
    return (
      <form onSubmit={sendCode} className="space-y-3">
        <label htmlFor="otp-phone" className="mb-1.5 block text-sm font-medium">Mobile number</label>
        <input id="otp-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" required placeholder="07700 900123" className={inputClass} />
        {error && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
        <Button type="submit" size="lg" disabled={pending} className="w-full">{pending ? "Sending…" : "Send code by SMS"}</Button>
      </form>
    );
  }

  return (
    <form onSubmit={verify} className="space-y-3">
      <p className="text-sm text-muted">We sent a 6-digit code to <span className="font-semibold text-ink">{sentTo}</span>.</p>
      <label htmlFor="otp-code" className="mb-1.5 block text-sm font-medium">Code</label>
      <input id="otp-code" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} placeholder="123456" className={`${inputClass} text-center text-lg tracking-[0.5em]`} />
      {error && <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">{error}</p>}
      <Button type="submit" size="lg" disabled={pending} className="w-full">{pending ? "Checking…" : mode === "link" ? "Verify number" : "Continue"}</Button>
      <div className="flex justify-between text-sm">
        <button type="button" onClick={() => setSentTo(null)} className="text-muted hover:text-brand">Change number</button>
        <button type="button" onClick={() => sendCode()} disabled={pending} className="font-medium text-brand hover:underline">Resend code</button>
      </div>
    </form>
  );
}
