import { Suspense } from "react";
import { AuthAside } from "@/components/auth/auth-aside";
import { AuthModal } from "@/components/auth/auth-modal";
import { AuthOptions, AuthOptionsSkeleton } from "@/components/auth/auth-options";

/** /login opened from inside the site: shown as a modal over the current page. */
export default function LoginModal({ searchParams }: PageProps<"/login">) {
  return (
    <AuthModal aside={<AuthAside idPrefix="auth-modal" />}>
      <Suspense fallback={<AuthOptionsSkeleton />}>
        <AuthOptions searchParams={searchParams} />
      </Suspense>
    </AuthModal>
  );
}
