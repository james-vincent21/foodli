import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/password-reset";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="font-display text-3xl font-semibold">Forgot your password?</h1>
      <p className="mb-6 mt-2 text-sm text-muted">Enter your email and we’ll send you a link to set a new one. Signed up with your phone? Just sign in with an SMS code.</p>
      <ForgotPasswordForm />
    </Container>
  );
}
