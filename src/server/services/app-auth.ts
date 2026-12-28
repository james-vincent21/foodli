import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { loadUser } from "@/server/auth";
import { db } from "@/server/db";
import { AppError } from "@/server/errors";

/**
 * Google sign-in for the mobile app. The app opens /app-auth/start in the system's sign-in browser;
 * after Google, /app-auth/finish sends a one-time code to the app (foodli://auth). The app trades the
 * code for its own session. The code alone is useless: the app must also know the secret ("verifier")
 * whose SHA-256 it sent at the start, so another app that grabs the link can't sign in (PKCE).
 */

const CODE_TTL_MS = 2 * 60_000;
export const APP_RETURN_URL = "foodli://auth";

const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");
const identifier = (code: string) => `app-auth:${sha256(code)}`;

export const challengeSchema = z.string().regex(/^[\w-]{43}$/, "Bad sign-in request.");
export const exchangeSchema = z.object({ code: z.string().min(20).max(100), verifier: z.string().min(43).max(128) });

export async function createAppCode(userId: string, challenge: string) {
  const code = randomBytes(32).toString("base64url");
  await db.verification.create({
    data: {
      id: randomBytes(16).toString("hex"),
      identifier: identifier(code),
      value: JSON.stringify({ userId, challenge }),
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  });
  return code;
}

/** Trades a one-time code for a new session token. Each code works once, right or wrong. */
export async function exchangeAppCode(raw: unknown) {
  const { code, verifier } = exchangeSchema.parse(raw);
  const failed = new AppError("Sign-in expired. Please try again.", 401);
  const row = await db.verification.findFirst({ where: { identifier: identifier(code) } });
  if (!row) throw failed;
  const { count } = await db.verification.deleteMany({ where: { id: row.id } });
  if (!count || row.expiresAt < new Date()) throw failed;
  const { userId, challenge } = JSON.parse(row.value) as { userId: string; challenge: string };
  if (sha256(verifier) !== challenge) throw failed;
  const user = await loadUser(userId);
  if (!user) throw new AppError("This account can't sign in.", 403);
  const { internalAdapter } = await auth.$context;
  const session = await internalAdapter.createSession(user.id);
  return { token: session.token };
}
