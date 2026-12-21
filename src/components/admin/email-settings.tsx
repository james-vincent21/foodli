"use client";

import { useRef } from "react";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { saveEmailSettingsAction, testEmailAction } from "@/server/actions/admin";

const PRESETS = [
  { label: "Gmail", host: "smtp.gmail.com", port: 465 },
  { label: "Hostinger email", host: "smtp.hostinger.com", port: 465 },
  { label: "Outlook / Microsoft 365", host: "smtp.office365.com", port: 587 },
] as const;

export type EmailDefaults = { host: string; port: number; user: string; fromName: string; fromEmail: string; hasPassword: boolean };

export function EmailSettingsForm({ defaults }: { defaults: EmailDefaults }) {
  const host = useRef<HTMLInputElement>(null);
  const port = useRef<HTMLInputElement>(null);
  return (
    <ActionForm action={saveEmailSettingsAction} className="grid gap-4 sm:grid-cols-2">
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <span className="text-xs text-muted">Fill in for:</span>
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              if (host.current) host.current.value = p.host;
              if (port.current) port.current.value = String(p.port);
            }}
            className="rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-line hover:text-brand hover:ring-brand"
          >
            {p.label}
          </button>
        ))}
      </div>
      <Field label="SMTP server">
        <input ref={host} name="host" required defaultValue={defaults.host} placeholder="smtp.gmail.com" autoComplete="off" className="field" />
      </Field>
      <Field label="Port" hint="465 (SSL) or 587 (STARTTLS).">
        <input ref={port} name="port" type="number" required min={1} max={65535} defaultValue={defaults.port} className="field" />
      </Field>
      <Field label="Username" hint="Usually the full email address.">
        <input name="user" required defaultValue={defaults.user} placeholder="hello@foodli.uk" autoComplete="off" className="field" />
      </Field>
      <Field label="Password" hint={defaults.hasPassword ? "Saved. Leave empty to keep it." : "For Gmail, an App password (16 letters)."}>
        <input name="pass" type="password" placeholder={defaults.hasPassword ? "••••••••••••" : ""} autoComplete="new-password" className="field" />
      </Field>
      <Field label="Sender name" hint="Shown as who the email is from.">
        <input name="fromName" defaultValue={defaults.fromName} placeholder="Foodli" maxLength={60} className="field" />
      </Field>
      <Field label="Sender email (optional)" hint="Leave empty to use the username. Gmail only allows your own address or a verified alias.">
        <input name="fromEmail" type="email" defaultValue={defaults.fromEmail} placeholder={defaults.user || "hello@foodli.uk"} className="field" />
      </Field>
      <div className="sm:col-span-2">
        <SubmitButton pendingText="Connecting…">Check and save</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function TestEmailForm({ to }: { to: string }) {
  return (
    <ActionForm action={testEmailAction}>
      <label className="label" htmlFor="test-to">Send a test email to</label>
      <div className="flex flex-wrap gap-2">
        <input id="test-to" name="to" type="email" required defaultValue={to} className="field min-w-0 flex-1" />
        <SubmitButton variant="outline" pendingText="Sending…">Send test</SubmitButton>
      </div>
    </ActionForm>
  );
}
