import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { ActionButton } from "@/components/ui/action-button";
import { Skeleton } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { formatDateTime } from "@/lib/time";
import { acceptAdminInviteAction } from "@/server/actions/admin-invite";
import { getCurrentUser } from "@/server/auth";
import { checkInvite } from "@/server/services/admin-invites";

export const metadata: Metadata = { title: "Admin invitation", robots: { index: false } };

export default function AdminInvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Container className="max-w-lg py-16">
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Invite params={params} />
      </Suspense>
    </Container>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="card p-6 text-center sm:p-8">
      <span className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
        <ShieldCheck className="size-7" aria-hidden />
      </span>
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <div className="mt-3 space-y-4 text-sm text-muted">{children}</div>
    </div>
  );
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connection();
  const [invite, user] = await Promise.all([checkInvite(token), getCurrentUser()]);
  const here = `/admin-invite/${token}`;

  if (invite.state !== "open") {
    const text = {
      invalid: "This invite link isn't valid. It may have been cancelled or replaced by a newer one.",
      expired: "This invite has expired.",
      used: "This invite has already been used.",
    }[invite.state];
    return (
      <Card title="Invite not available">
        <p>{text} Ask a Foodli super admin to send you a new one.</p>
        {user?.role === "ADMIN" && <ButtonLink href="/admin">Open the admin panel</ButtonLink>}
      </Card>
    );
  }

  const intro = (
    <p>
      {invite.inviter ? <b className="text-ink">{invite.inviter}</b> : "A Foodli super admin"} invited <b className="text-ink">{invite.email}</b> to
      become a Foodli admin. The invite works until {formatDateTime(invite.expiresAt)}.
    </p>
  );

  if (!user) {
    return (
      <Card title="You're invited">
        {intro}
        <p>Sign in, or create an account, with <b className="text-ink">{invite.email}</b> to accept.</p>
        <ButtonLink href={`/login?next=${encodeURIComponent(here)}`} className="w-full">Sign in to accept</ButtonLink>
      </Card>
    );
  }

  if (user.email.toLowerCase() !== invite.email) {
    return (
      <Card title="Wrong account">
        {intro}
        <p>
          You&apos;re signed in as <b className="text-ink">{user.email}</b>. Sign out, then sign in with <b className="text-ink">{invite.email}</b>.
        </p>
        <SignOutButton />
      </Card>
    );
  }

  if (user.role === "ADMIN") {
    return (
      <Card title="You're already an admin">
        <ButtonLink href="/admin" className="w-full">Open the admin panel</ButtonLink>
      </Card>
    );
  }

  if (!user.emailVerified) {
    return (
      <Card title="Confirm your email first">
        {intro}
        <p>We sent a confirmation link to <b className="text-ink">{invite.email}</b> when you signed up. Open it, then come back to this page.</p>
      </Card>
    );
  }

  return (
    <Card title="You're invited">
      {intro}
      <p>Admins can see all orders, kitchens and customers, and change settings.</p>
      <ActionButton action={acceptAdminInviteAction.bind(null, token)} variant="primary" size="lg" className="w-full">
        Accept and open the admin panel
      </ActionButton>
    </Card>
  );
}
