"use client";

import { useState } from "react";
import { AppleIcon, GoogleIcon } from "@/components/icons/brand-icons";
import { buttonClasses, type ButtonVariant } from "@/components/ui/button";
import { signIn } from "@/lib/auth/client";
import type { SocialProvider } from "@/lib/auth/providers";

const providerUi: Record<SocialProvider, { label: string; Icon: typeof GoogleIcon; variant: ButtonVariant }> = {
  google: {
    label: "Continue with Google",
    Icon: GoogleIcon,
    variant: "outline",
  },
  // Apple's guidelines ask for a black (or white) button with the Apple logo.
  apple: {
    label: "Continue with Apple",
    Icon: AppleIcon,
    variant: "black",
  },
};

type Props = {
  /** Providers with keys configured. */
  enabled: SocialProvider[];
  /** Buttons to show; one that isn't enabled explains that when clicked. */
  shown?: SocialProvider[];
  callbackURL: string;
  errorCallbackURL?: string;
};

export function SocialSignIn({ enabled, shown = enabled, callbackURL, errorCallbackURL = "/login" }: Props) {
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSignIn(provider: SocialProvider) {
    setError(null);
    if (!enabled.includes(provider)) {
      setError(`${providerUi[provider].label.replace("Continue with ", "")} sign-in isn't set up yet.`);
      return;
    }
    setPending(provider);
    const { error } = await signIn.social({
      provider,
      callbackURL,
      errorCallbackURL,
    });
    // On success the browser is already navigating to the provider.
    if (error) {
      setError(error.message ?? "Could not start sign-in. Please try again.");
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {shown.map((provider) => {
        const { label, Icon, variant } = providerUi[provider];
        const isPending = pending === provider;
        return (
          <div key={provider}>
            <button
              type="button"
              onClick={() => handleSignIn(provider)}
              disabled={pending !== null}
              aria-busy={isPending}
              className={buttonClasses({ variant, size: "lg", className: "w-full" })}
            >
              {isPending ? <Spinner /> : <Icon className="size-5" />}
              {isPending ? "Redirecting…" : label}
            </button>
          </div>
        );
      })}
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg className="size-5 animate-spin" viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
