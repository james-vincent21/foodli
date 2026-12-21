import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";
import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { unseal } from "@/server/secret-box";
import { superAdminEmails } from "@/server/super-admin";

/**
 * Message providers, called only by the background worker (or inline when Redis is absent).
 * With no credentials set, messages are printed to the console so local development works.
 *
 * Email: SMTP, set in Admin → Settings → Email sending, or with SMTP_* in the environment (e.g.
 * Gmail with an app password). RESEND_API_KEY can be used instead.
 */

let resend: Resend | null = null;
let smtp: { sig: string; transport: Transporter } | null = null;

export type SmtpConfig = { host: string; port: number; user: string; pass: string; from: string; source: "admin" | "env" };

const defaultFrom = (user: string) => `Foodli <${user}>`;

/**
 * The SMTP account to send with: the one saved in Admin → Settings, else SMTP_* from the
 * environment, else none. Read on every send so a change in the panel applies at once.
 */
export async function smtpConfig(): Promise<SmtpConfig | null> {
  const s = await db.settings.findUnique({
    where: { id: "global" },
    select: { smtpHost: true, smtpPort: true, smtpUser: true, smtpPassEnc: true, emailFrom: true },
  });
  const pass = unseal(s?.smtpPassEnc);
  if (s?.smtpUser && pass) {
    return { host: s.smtpHost || "smtp.gmail.com", port: s.smtpPort || 465, user: s.smtpUser, pass, from: s.emailFrom || defaultFrom(s.smtpUser), source: "admin" };
  }
  // From the environment. With only SMTP_PASS set, the account is the (first) super admin's email.
  const envUser = process.env.SMTP_USER || (process.env.SMTP_PASS ? superAdminEmails()[0] : "");
  if (envUser && process.env.SMTP_PASS) {
    return {
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT ?? 465),
      user: envUser,
      pass: process.env.SMTP_PASS.replace(/\s+/g, ""),
      from: process.env.EMAIL_FROM ?? defaultFrom(envUser),
      source: "env",
    };
  }
  return null;
}

export function smtpTransport(c: Pick<SmtpConfig, "host" | "port" | "user" | "pass">) {
  return nodemailer.createTransport({
    host: c.host,
    port: c.port,
    secure: c.port === 465, // 587 and 25 upgrade with STARTTLS
    auth: { user: c.user, pass: c.pass },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
}

export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  const c = await smtpConfig();
  if (c) {
    const sig = createHash("sha256").update([c.host, c.port, c.user, c.pass].join("\n")).digest("hex");
    if (smtp?.sig !== sig) {
      smtp?.transport.close();
      smtp = { sig, transport: smtpTransport(c) };
    }
    await smtp.transport.sendMail({ from: c.from, to, subject, text, html: toHtml(text) });
    return;
  }
  if (process.env.RESEND_API_KEY) {
    resend ??= new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: process.env.EMAIL_FROM ?? "Foodli <noreply@foodli.example>", to, subject, text, html: toHtml(text) });
    if (error) throw new Error(`Resend: ${error.message}`);
    return;
  }
  console.info(`[email:dev] to=${to} subject="${subject}"\n${text}\n`);
}

/**
 * Generic HTTP SMS gateway. Most SMS gateways (Twilio-style or UK bulk SMS providers) accept
 * a POST with api key, sender id, number and message. Field names are configurable by env vars.
 */
export async function sendSms({ to, text }: { to: string; text: string }) {
  const url = process.env.SMS_API_URL;
  if (!url) {
    console.info(`[sms:dev] to=${to}\n${text}\n`);
    return;
  }
  const f = {
    key: process.env.SMS_FIELD_KEY ?? "api_key",
    sender: process.env.SMS_FIELD_SENDER ?? "senderid",
    to: process.env.SMS_FIELD_TO ?? "number",
    text: process.env.SMS_FIELD_TEXT ?? "message",
  };
  const body = new URLSearchParams({
    [f.key]: process.env.SMS_API_KEY ?? "",
    [f.sender]: process.env.SMS_SENDER_ID ?? "",
    [f.to]: to.replace(/^\+/, ""),
    [f.text]: text,
  });
  const res = await fetch(url, { method: "POST", body, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`SMS gateway HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function toHtml(text: string) {
  const body = escapeHtml(text)
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#eb1531">$1</a>')
    .replace(/\n/g, "<br>");
  return `<div style="font-family:Inter,Arial,sans-serif;font-size:15px;line-height:1.6;color:#1c1212;max-width:560px;margin:auto;padding:24px">
<div style="font-weight:700;font-size:20px;color:#eb1531;margin-bottom:16px">Foodli</div>${body}</div>`;
}

/** Whether email really leaves the server (otherwise it is only printed in the worker log). */
export async function emailConfigured() {
  return Boolean((await smtpConfig()) || process.env.RESEND_API_KEY);
}

export { toHtml as emailHtml };
