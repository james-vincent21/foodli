import { redirect } from "next/navigation";
import { getEnabledProviders, getShownProviders } from "@/lib/auth/providers";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { getSession } from "@/lib/auth/server";
import { AuthForm } from "./auth-form";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

// Better Auth sends errors back as ?error=<code>.
const errorMessages: Record<string, string> = {
  access_denied: "Sign-in was cancelled. Try again whenever you're ready.",
  state_mismatch: "Your sign-in link expired. Please start again.",
  please_restart_the_process: "Your sign-in link expired. Please start again.",
};

/**
 * Reads the request (query and session), so it must render inside <Suspense>.
 * Shared by the /login page and the sign-in modal.
 */
export async function AuthOptions({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // Empty when no page was asked for: /welcome then picks one from the account's role.
  const next = safeRedirectPath(params.next, "");

  if (await getSession()) redirect(next || "/welcome");

  const errorCode = typeof params.error === "string" ? params.error : undefined;
  const error = errorCode
    ? (errorMessages[errorCode] ?? "We couldn't sign you in. Please try again.")
    : undefined;

  return (
    <AuthForm
      initialMode={params.mode === "signup" ? "signup" : "signin"}
      enabled={getEnabledProviders()}
      shown={getShownProviders()}
      next={next}
      initialRole={params.as === "chef" || next.startsWith("/become-a-cook") ? "chef" : "customer"}
      error={error}
    />
  );
}

export function AuthOptionsSkeleton() {
  return (
    <div aria-hidden>
      <div className="h-9 w-56 animate-pulse rounded-lg bg-brand-soft" />
      <div className="mt-3 h-4 w-72 max-w-full animate-pulse rounded bg-brand-soft" />
      <div className="mt-8 space-y-3">
        <div className="h-12 animate-pulse rounded-full bg-brand-soft" />
        <div className="h-12 animate-pulse rounded-full bg-brand-soft" />
      </div>
    </div>
  );
}
