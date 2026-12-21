import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { Resend } from "resend";

/**
 * Message providers, called only by the background worker (or inline when Redis is absent).
 * With no credentials set, messages are printed to the console so local development works.
 *
 * Email: SMTP (e.g. Gmail with an app password: SMTP_USER=you@gmail.com, SMTP_PASS=<16-char app
 * password>). RESEND_API_KEY can be used instead.
 */

let smtp: Transporter | null = null;
let resend: Resend | null = null;

const FROM = () => process.env.EMAIL_FROM ?? (process.env.SMTP_USER ? `Foodli <${process.env.SMTP_USER}>` : "Foodli <noreply@foodli.example>");

export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (process.env.SMTP_USER && process.env.SMTP_PASS) {
    smtp ??= nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT ?? 465),
      secure: Number(process.env.SMTP_PORT ?? 465) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS.replace(/\s+/g, "") },
    });
    await smtp.sendMail({ from: FROM(), to, subject, text, html: toHtml(text) });
    return;
  }
  if (process.env.RESEND_API_KEY) {
    resend ??= new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({ from: FROM(), to, subject, text, html: toHtml(text) });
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
export function emailConfigured() {
  return Boolean((process.env.SMTP_USER && process.env.SMTP_PASS) || process.env.RESEND_API_KEY);
}
