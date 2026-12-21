import type { Metadata } from "next";
import { currencySymbol } from "@/lib/money";
import { PageHeader } from "@/components/ui/bits";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { saveSettingsAction, saveTemplatesAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { stripeEnabled } from "@/server/env";
import { DEFAULT_TEMPLATES, TEMPLATE_INFO, type Template, type TemplateKey } from "@/server/notifications/templates";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Settings" };

export default async function AdminSettingsPage() {
  await requireAdmin();
  const s = await getSettings();
  const overrides = (s.notificationTemplates ?? {}) as Partial<Record<TemplateKey, Template>>;
  const services = [
    ["Stripe card payments", stripeEnabled()],
    ["SMS gateway", Boolean(process.env.SMS_API_URL)],
    ["Email (SMTP or Resend)", Boolean((process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY)],
    ["Cloudinary file storage", Boolean(process.env.CLOUDINARY_URL || process.env.CLOUDINARY_CLOUD_NAME)],
    ["Redis background worker", Boolean(process.env.REDIS_URL)],
  ] as const;

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Money and contact</h2>
          <p className="mt-1 text-sm text-muted">Commission and platform charge are copied onto each order when it is placed, so changes apply to new orders only.</p>
          <ActionForm action={saveSettingsAction} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Commission (%)" hint="Taken from each kitchen's part of an order.">
              <input name="commissionRate" type="number" min={0} max={100} step="0.1" defaultValue={s.commissionRate} className="field" />
            </Field>
            <Field label={`Platform charge per order part (${currencySymbol(s.currency)})`} hint="A fixed amount deducted from the kitchen's earnings. 0 for none.">
              <input name="platformCharge" type="number" min={0} step="0.01" defaultValue={s.platformCharge / 100} className="field" />
            </Field>
            <Field label="Currency" hint="3-letter code. Stripe must support it.">
              <input name="currency" defaultValue={s.currency} maxLength={3} className="field uppercase" />
            </Field>
            <Field label="Support phone">
              <input name="contactPhone" defaultValue={s.contactPhone} className="field" />
            </Field>
            <Field label="Support email" className="sm:col-span-2">
              <input name="contactEmail" type="email" defaultValue={s.contactEmail} className="field" />
            </Field>
            <div className="sm:col-span-2"><SubmitButton>Save settings</SubmitButton></div>
          </ActionForm>
        </section>
        <section className="card h-fit p-5">
          <h2 className="font-display text-lg font-semibold">Connected services</h2>
          <p className="mt-1 text-xs text-muted">Set in the server’s environment file.</p>
          <ul className="mt-3 space-y-2 text-sm">
            {services.map(([label, on]) => (
              <li key={label} className="flex items-center justify-between gap-2">{label}<span className={on ? "font-semibold text-emerald-700" : "text-muted"}>{on ? "On" : "Off"}</span></li>
            ))}
          </ul>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-display text-lg font-semibold">Notification templates</h2>
        <p className="mt-1 text-sm text-muted">Leave a box empty to use the default text (shown as the placeholder). Use the {"{{placeholders}}"} listed for each message.</p>
        <ActionForm action={saveTemplatesAction} className="mt-4 space-y-5">
          {(Object.keys(TEMPLATE_INFO) as TemplateKey[]).map((key) => {
            const def = DEFAULT_TEMPLATES[key];
            const cur = overrides[key] ?? {};
            return (
              <fieldset key={key} className="rounded-xl border border-line p-4">
                <legend className="px-1 text-sm font-semibold">{TEMPLATE_INFO[key].label}</legend>
                <p className="mb-3 text-xs text-muted">Placeholders: {TEMPLATE_INFO[key].vars.map((v) => `{{${v}}}`).join(" ")}</p>
                <div className="grid gap-3 lg:grid-cols-2">
                  {def.sms !== undefined && (
                    <Field label="SMS"><textarea name={`${key}.sms`} rows={3} defaultValue={cur.sms} placeholder={def.sms} className="field text-xs" /></Field>
                  )}
                  {def.email !== undefined && (
                    <div className="space-y-2">
                      <Field label="Email subject"><input name={`${key}.subject`} defaultValue={cur.subject} placeholder={def.subject} className="field text-xs" /></Field>
                      <Field label="Email body"><textarea name={`${key}.email`} rows={4} defaultValue={cur.email} placeholder={def.email} className="field text-xs" /></Field>
                    </div>
                  )}
                </div>
              </fieldset>
            );
          })}
          <SubmitButton>Save templates</SubmitButton>
        </ActionForm>
      </section>
    </>
  );
}
