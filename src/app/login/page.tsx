import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthAside } from "@/components/auth/auth-aside";
import { AuthOptions, AuthOptionsSkeleton } from "@/components/auth/auth-options";
import { Logo } from "@/components/ui/logo";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false },
};

/** Full page for direct visits and refreshes. In-site links open the modal instead. */
export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden bg-brand lg:block">
        <AuthAside idPrefix="auth-page" />
      </section>

      <section className="flex items-center justify-center bg-white px-5 py-16">
        <div className="w-full max-w-sm">
          <Logo className="mb-10 lg:hidden" />
          <Suspense fallback={<AuthOptionsSkeleton />}>
            <AuthOptions searchParams={searchParams} />
          </Suspense>
          <p className="mt-10 text-center text-sm">
            <Link href="/" className="font-medium text-brand hover:underline">
              ← Back to home
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
