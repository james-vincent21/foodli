import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
import { AppError } from "@/server/auth";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { notify } from "@/server/notifications";
import { inbox, live } from "@/server/realtime";
import { isSuperAdmin } from "@/server/super-admin";
import { formatDateTime } from "@/lib/time";

/**
 * Admin invitations. A super admin enters an email address; that address gets a one-time link.
 * Whoever opens it signed in with that same, verified address becomes an admin. Only a hash of the
 * link's token is kept, so a leaked database can't be used to accept invites.
 */

const INVITE_DAYS = 7;
const hash = (token: string) => createHash("sha256").update(token).digest("hex");
const inviteUrl = (token: string) => `${env.appUrl}/admin-invite/${token}`;

export const inviteEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter a valid email address."));

type Inviter = { id: string; name: string; email: string; emailVerified: boolean };

function assertSuper(me: Inviter) {
  if (!isSuperAdmin(me)) throw new AppError("Only a super admin can invite admins.", 403);
}

/** Sends a fresh link to this address, replacing any earlier one. Returns the link to show once. */
export async function inviteAdmin(me: Inviter, rawEmail: string) {
  assertSuper(me);
  const email = inviteEmailSchema.parse(rawEmail);
  const existing = await db.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } } });
  if (existing?.role === "ADMIN" && !existing.banned) throw new AppError("That person is already an admin.");
  if (existing?.banned) throw new AppError("That account is blocked. Unblock it first.");

  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + INVITE_DAYS * 86_400_000);
  await db.$transaction([
    db.adminInvite.updateMany({ where: { email, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } }),
    db.adminInvite.create({ data: { email, tokenHash: hash(token), invitedById: me.id, expiresAt } }),
  ]);

  const url = inviteUrl(token);
  await notify("admin_invite", { email }, { inviter: me.name, url, expires: formatDateTime(expiresAt) });
  if (existing) {
    await inbox.push([existing.id], { kind: "admin_invite", title: "You're invited to become an admin", body: `${me.name} invited you.`, url: `/admin-invite/${token}` });
  }
  live.changed([], ["users"], { admins: true });
  return { url, email };
}

/** Sends a new link for a pending invite (the old link stops working). */
export async function resendAdminInvite(me: Inviter, inviteId: string) {
  assertSuper(me);
  const invite = await db.adminInvite.findUnique({ where: { id: inviteId } });
  if (!invite || invite.acceptedAt || invite.revokedAt) throw new AppError("This invite is no longer open.");
  return inviteAdmin(me, invite.email);
}

export async function revokeAdminInvite(me: Inviter, inviteId: string) {
  assertSuper(me);
  const { count } = await db.adminInvite.updateMany({ where: { id: inviteId, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!count) throw new AppError("This invite is no longer open.");
  live.changed([], ["users"], { admins: true });
}

export async function listPendingInvites() {
  return db.adminInvite.findMany({
    where: { acceptedAt: null, revokedAt: null },
    orderBy: { createdAt: "desc" },
    include: { invitedBy: { select: { name: true } } },
  });
}

export type InviteCheck =
  | { state: "invalid" | "expired" | "used" }
  | { state: "open"; email: string; inviter: string | null; expiresAt: Date };

/** What an invite link points at, without changing anything. */
export async function checkInvite(token: string): Promise<InviteCheck> {
  if (!/^[\w-]{20,100}$/.test(token)) return { state: "invalid" };
  const invite = await db.adminInvite.findUnique({ where: { tokenHash: hash(token) }, include: { invitedBy: { select: { name: true } } } });
  if (!invite || invite.revokedAt) return { state: "invalid" };
  if (invite.acceptedAt) return { state: "used" };
  if (invite.expiresAt < new Date()) return { state: "expired" };
  return { state: "open", email: invite.email, inviter: invite.invitedBy?.name ?? null, expiresAt: invite.expiresAt };
}

/** Makes the signed-in user an admin, if the link is open and was sent to their verified address. */
export async function acceptAdminInvite(user: { id: string; email: string; emailVerified: boolean; banned: boolean }, token: string) {
  const invite = await db.adminInvite.findUnique({ where: { tokenHash: hash(token) } });
  if (!invite || invite.revokedAt) throw new AppError("This invite link is not valid. Ask for a new one.");
  if (invite.acceptedAt) throw new AppError("This invite has already been used.");
  if (invite.expiresAt < new Date()) throw new AppError("This invite has expired. Ask for a new one.");
  if (invite.email !== user.email.toLowerCase()) throw new AppError(`This invite is for ${invite.email}. Sign in with that address.`, 403);
  if (!user.emailVerified) throw new AppError("Confirm your email address first, then open the link again.", 403);
  if (user.banned) throw new AppError("This account is blocked.", 403);

  // Claim the invite and promote in one step, so a link can't be used twice.
  await db.$transaction(async (tx) => {
    const { count } = await tx.adminInvite.updateMany({
      where: { id: invite.id, acceptedAt: null, revokedAt: null },
      data: { acceptedAt: new Date(), acceptedById: user.id },
    });
    if (!count) throw new AppError("This invite has already been used.");
    await tx.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  });

  await inbox.pushAdmins({ kind: "admin_joined", title: "New admin joined", body: `${invite.email} accepted their invite.`, url: "/admin/admins" });
  live.changed([user.id], ["users"], { admins: true });
}
