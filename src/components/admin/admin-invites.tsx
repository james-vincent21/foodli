"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { FormMessage, SubmitButton } from "@/components/ui/form";
import type { InviteResult } from "@/server/actions/admin";
import { inviteAdminAction, resendAdminInviteAction } from "@/server/actions/admin";

type Sent = { url: string; email: string; emailed: boolean };

/** The link that was just made. It is shown once: only a hash is stored, so it can't be shown again later. */
function SentLink({ sent }: { sent: Sent }) {
  return (
    <div className="mt-3 rounded-xl border border-line bg-cream/60 p-3 text-sm">
      <p className="text-ink">
        {sent.emailed ? (
          <>Emailed to <b>{sent.email}</b>. You can also send them this link yourself:</>
        ) : (
          <>
            Email isn&apos;t set up on the server yet, so nothing was sent. Copy this link and send it to <b>{sent.email}</b> yourself:
          </>
        )}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-lg bg-white px-2 py-1.5 text-xs ring-1 ring-line">{sent.url}</code>
        <CopyButton value={sent.url} label="Copy link" />
      </div>
      <p className="mt-2 text-xs text-muted">The link is shown only now. Use Resend for a new one.</p>
    </div>
  );
}

export function InviteAdminForm() {
  const [state, action] = useActionState<InviteResult | null, FormData>(inviteAdminAction, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action}>
      <label className="label" htmlFor="invite-email">Email address</label>
      <div className="flex flex-wrap gap-2">
        <input id="invite-email" name="email" type="email" required autoComplete="off" placeholder="name@example.com" className="field min-w-0 flex-1" />
        <SubmitButton pendingText="Sending…">Send invite</SubmitButton>
      </div>
      <p className="mt-1 text-xs text-muted">They sign in (or sign up) with this exact address and accept. The link works for 7 days.</p>
      {state?.ok && state.data ? <SentLink sent={state.data} /> : <FormMessage state={state} />}
    </form>
  );
}

export function ResendInviteButton({ inviteId }: { inviteId: string }) {
  const [pending, start] = useTransition();
  const [sent, setSent] = useState<Sent | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="inline-flex flex-col items-end">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const r = await resendAdminInviteAction(inviteId);
            if (r.ok && r.data) setSent(r.data);
            else if (!r.ok) setError(r.error);
          });
        }}
      >
        {pending ? "Sending…" : "Resend"}
      </Button>
      {error && <span className="text-xs text-danger">{error}</span>}
      {sent && <div className="w-80 max-w-full text-left"><SentLink sent={sent} /></div>}
    </div>
  );
}
