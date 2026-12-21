"use client";

import { useEffect, useState } from "react";
import { UserAvatar } from "@/components/auth/user-avatar";
import { authClient } from "@/lib/auth/client";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { changePasswordAction, updateAccountAction } from "@/server/actions/account";

/** Photo and name. Shows the chosen photo before it is uploaded. */
export function ProfileBasicsForm({ name, image }: { name: string; image: string | null }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [remove, setRemove] = useState(false);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);
  const shown = preview ?? (remove ? null : image);

  return (
    <ActionForm
      action={updateAccountAction}
      onSuccess={() => {
        setPreview(null);
        setRemove(false);
        // Header avatar and name come from the client session: ask it to refetch.
        authClient.$store.notify("$sessionSignal");
      }}
      className="space-y-5"
    >
      <div className="flex flex-wrap items-center gap-5">
        <UserAvatar name={name} image={shown} className="size-20 text-2xl ring-4 ring-brand-soft" />
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <label className="inline-flex h-9 cursor-pointer items-center rounded-full bg-ink px-4 text-sm font-semibold text-white transition hover:bg-ink/85">
              {image || preview ? "Change photo" : "Upload photo"}
              <input
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  setPreview(f ? URL.createObjectURL(f) : null);
                  setRemove(false);
                }}
              />
            </label>
            {(image || preview) && !remove && (
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setRemove(true);
                }}
                className="h-9 rounded-full px-4 text-sm font-semibold text-muted ring-1 ring-line transition hover:text-ink"
              >
                Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted">JPG, PNG or WebP, up to 5 MB.</p>
        </div>
        {remove && <input type="hidden" name="removePhoto" value="true" />}
      </div>
      <Field label="Name" className="max-w-md">
        <input name="name" defaultValue={name} required minLength={2} maxLength={60} className="field" autoComplete="name" />
      </Field>
      <SubmitButton>Save profile</SubmitButton>
    </ActionForm>
  );
}

export function PasswordForm({ hasPassword, email }: { hasPassword: boolean; email: string | null }) {
  return (
    <ActionForm action={changePasswordAction} resetOnSuccess className="grid max-w-md gap-4">
      {!hasPassword && (
        <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink">
          You sign in with Google or a mobile code. Set a password to also sign in with
          {email ? <> <span className="font-semibold">{email}</span></> : " your email"}.
        </p>
      )}
      {hasPassword && (
        <Field label="Current password">
          <input type="password" name="current" required className="field" autoComplete="current-password" />
        </Field>
      )}
      <Field label="New password" hint="At least 8 characters.">
        <input type="password" name="next" required minLength={8} className="field" autoComplete="new-password" />
      </Field>
      <Field label="Repeat new password">
        <input type="password" name="confirm" required minLength={8} className="field" autoComplete="new-password" />
      </Field>
      {hasPassword && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="signOutOthers" defaultChecked className="size-4 accent-brand" />
          Sign out my other devices
        </label>
      )}
      <div>
        <SubmitButton pendingText="Updating…">{hasPassword ? "Change password" : "Set password"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
