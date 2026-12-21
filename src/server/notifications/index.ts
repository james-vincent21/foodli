import "server-only";
import { getSettings } from "@/server/settings";
import { enqueue } from "./queue";
import { DEFAULT_TEMPLATES, render, type Template, type TemplateKey } from "./templates";

type Vars = Record<string, string | number | null | undefined>;

async function template(key: TemplateKey): Promise<Template> {
  const settings = await getSettings();
  const overrides = (settings.notificationTemplates ?? {}) as Partial<Record<TemplateKey, Template>>;
  return { ...DEFAULT_TEMPLATES[key], ...stripEmpty(overrides[key]) };
}

function stripEmpty(t?: Template): Template {
  if (!t) return {};
  return Object.fromEntries(Object.entries(t).filter(([, v]) => typeof v === "string" && v.trim())) as Template;
}

/** Queues the SMS and/or email for a template. Missing phone or email is skipped. */
export async function notify(key: TemplateKey, to: { phone?: string | null; email?: string | null }, vars: Vars) {
  const t = await template(key);
  const jobs: Promise<unknown>[] = [];
  if (t.sms && to.phone) jobs.push(enqueue({ channel: "SMS", to: to.phone, body: render(t.sms, vars) }));
  if (t.email && to.email && !isPlaceholderEmail(to.email)) {
    jobs.push(enqueue({ channel: "EMAIL", to: to.email, subject: render(t.subject ?? "Foodli", vars), body: render(t.email, vars) }));
  }
  await Promise.all(jobs);
}

/** Phone-only sign-ups get a generated address; never email it. */
export function isPlaceholderEmail(email: string) {
  return email.endsWith("@phone.foodli.local");
}
