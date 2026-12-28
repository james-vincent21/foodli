import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { refresh } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { ZodError } from "zod";
import { AppError } from "@/server/auth";
import { UploadError } from "@/server/storage";

export type ActionResult<T = void> = { ok: true; data?: T; message?: string } | { ok: false; error: string };

/** Set while the mobile app's API runs an action: there is no page to refresh (and Next forbids it there). */
export const fromApi = new AsyncLocalStorage<true>();

/** Runs an action, turns rule violations into a message for the form, and refreshes the page. */
export async function run<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    if (!fromApi.getStore()) refresh();
    return { ok: true, data, message };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof ZodError) return { ok: false, error: err.issues[0]?.message ?? "Please check the form." };
    if (err instanceof AppError || err instanceof UploadError) return { ok: false, error: err.message };
    console.error("[action]", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

export const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
export const num = (f: FormData, k: string) => {
  const v = str(f, k);
  return v === "" ? undefined : Number(v);
};
/** Pounds typed in a form ("12" or "12.50") → pence. */
export const money = (f: FormData, k: string) => {
  const v = num(f, k);
  return v === undefined || Number.isNaN(v) ? undefined : Math.round(v * 100);
};
export const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";
export const file = (f: FormData, k: string) => {
  const v = f.get(k);
  return v instanceof File && v.size > 0 ? v : null;
};
