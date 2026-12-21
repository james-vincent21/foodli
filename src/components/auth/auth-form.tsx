"use client";

import { ChefHat, ShoppingBag, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { SocialProvider } from "@/lib/auth/providers";
import { cn } from "@/lib/cn";
import { EmailAuthForm } from "./email-auth-form";
import { PhoneAuthForm } from "./phone-auth-form";
import { SocialSignIn } from "./social-sign-in";
import "./auth-modal.css";

export type AuthMode = "signin" | "signup";
export type SignUpRole = "customer" | "chef";

const copy: Record<AuthMode, { title: string; subtitle: string; switchText: string; switchAction: string }> = {
  signin: {
    title: "Welcome back",
    subtitle: "Sign in and we'll take you to the right place: your orders, your kitchen or the admin panel.",
    switchText: "New here?",
    switchAction: "Create an account",
  },
  signup: {
    title: "Create your account",
    subtitle: "Tell us how you'll use foodli.",
    switchText: "Already have an account?",
    switchAction: "Sign in",
  },
};

const roles: { value: SignUpRole; icon: LucideIcon; title: string; text: string }[] = [
  { value: "customer", icon: ShoppingBag, title: "Customer", text: "Order home-cooked food" },
  { value: "chef", icon: ChefHat, title: "Home chef", text: "Cook and sell from home" },
];

type Props = {
  initialMode: AuthMode;
  initialRole: SignUpRole;
  enabled: SocialProvider[];
  shown: SocialProvider[];
  /** Page that asked for sign-in, or "" to let the account's role decide. */
  next: string;
  error?: string;
};

/** Where every sign-in method returns to: /welcome sends each role to its own home. */
function welcomeURL(next: string, role: SignUpRole | null) {
  const q = new URLSearchParams();
  if (next) q.set("next", next);
  if (role === "chef") q.set("as", "chef");
  const s = q.toString();
  return s ? `/welcome?${s}` : "/welcome";
}

/**
 * Sign in and sign up share one form. Switching mode is local state, not a new URL.
 */
export function AuthForm({ initialMode, initialRole, enabled, shown, next, error }: Props) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<SignUpRole>(initialRole);
  const [method, setMethod] = useState<"phone" | "email">("phone");

  // Next.js keeps a closed modal mounted but hidden, with its state. Effects re-run each time
  // it is shown again, so this puts the form back in the mode the link asked for.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on re-show, see above
    setMode(initialMode);
    setRole(initialRole);
  }, [initialMode, initialRole]);

  const t = copy[mode];
  const callbackURL = welcomeURL(next, mode === "signup" ? role : null);
  const errorCallbackURL = `/login?${new URLSearchParams({ ...(next ? { next } : {}), ...(mode === "signup" ? { mode, as: role } : {}) })}`;

  return (
    <div className="auth-stagger">
      <div key={mode} className="auth-swap">
        <h2 id="auth-title" className="font-display text-3xl font-semibold tracking-tight">
          {t.title}
        </h2>
        <p className="mt-2 text-sm text-muted">{t.subtitle}</p>
      </div>

      {error && (
        <p role="alert" className="mt-6 rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      {mode === "signup" && (
        <div role="radiogroup" aria-label="I want to join as" className="mt-6 grid grid-cols-2 gap-3">
          {roles.map((r) => (
            <button
              key={r.value}
              type="button"
              role="radio"
              aria-checked={role === r.value}
              onClick={() => setRole(r.value)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl border-2 p-4 text-left transition",
                role === r.value ? "border-brand bg-brand-soft" : "border-line hover:border-brand/40",
              )}
            >
              <r.icon aria-hidden className={cn("size-6", role === r.value ? "text-brand" : "text-muted")} strokeWidth={1.75} />
              <span className="font-semibold">{r.title}</span>
              <span className="text-xs leading-snug text-muted">{r.text}</span>
            </button>
          ))}
        </div>
      )}
      {mode === "signup" && role === "chef" && (
        <p className="mt-3 text-xs leading-relaxed text-muted">
          After creating your account you&rsquo;ll fill in a short kitchen application with your ID. We check every kitchen before it goes live.
        </p>
      )}

      <div className="mt-6">
        <SocialSignIn enabled={enabled} shown={shown} callbackURL={callbackURL} errorCallbackURL={errorCallbackURL} />
      </div>
      <div className="my-6 flex items-center gap-3 text-xs font-medium uppercase tracking-wider text-muted">
        <span className="h-px flex-1 bg-line" />
        or
        <span className="h-px flex-1 bg-line" />
      </div>

      <div role="tablist" aria-label="Sign-in method" className="mb-5 grid grid-cols-2 rounded-full bg-brand-soft p-1 text-sm font-semibold">
        {(["phone", "email"] as const).map((m) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={method === m}
            onClick={() => setMethod(m)}
            className={method === m ? "rounded-full bg-white py-2 shadow-sm" : "rounded-full py-2 text-muted"}
          >
            {m === "phone" ? "Mobile number" : "Email"}
          </button>
        ))}
      </div>

      {method === "phone" ? (
        <PhoneAuthForm callbackURL={callbackURL} />
      ) : (
        <div key={`form-${mode}`} className="auth-swap">
          <EmailAuthForm mode={mode} callbackURL={callbackURL} />
        </div>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        {t.switchText}{" "}
        <button
          type="button"
          onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="font-semibold text-brand hover:underline"
        >
          {t.switchAction}
        </button>
      </p>

      <p className="mt-6 text-center text-xs leading-relaxed text-muted">
        By continuing you agree to our{" "}
        <Link href="/legal" className="font-medium text-ink underline underline-offset-2">
          Terms and Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
