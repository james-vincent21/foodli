import "server-only";
import { redirect } from "next/navigation";
import type { Role } from "@/generated/prisma/enums";
import { getSession } from "@/lib/auth/server";
import { db } from "./db";
import { AppError } from "./errors";

export { AppError };
import { isSuperAdmin } from "./super-admin";

/** The signed-in user, read fresh from the database (roles can change mid-session), or null. */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return loadUser(session.user.id);
}

/** Reads the user; a verified super admin is promoted to ADMIN here if a hook missed it. */
export async function loadUser(id: string) {
  const user = await db.user.findUnique({ where: { id } });
  if (!user) return null;
  if (isSuperAdmin(user) && (user.role !== "ADMIN" || user.banned)) {
    return db.user.update({ where: { id }, data: { role: "ADMIN", banned: false } });
  }
  if (user.banned) return null;
  return user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/** For pages: sends visitors to the login page, then back. */
export async function requireUser(next = "/account") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireRole(roles: Role[], next: string) {
  const user = await requireUser(next);
  if (!roles.includes(user.role)) redirect("/account?denied=1");
  return user;
}


/** For server actions and the API: throws instead of redirecting. */
export async function actionUser(roles?: Role[]) {
  const user = await getCurrentUser();
  if (!user) throw new AppError("Please sign in first.", 401);
  if (roles && !roles.includes(user.role)) throw new AppError("You don't have access to this.", 403);
  return user;
}

export async function getVendorForUser(userId: string) {
  return db.vendor.findUnique({ where: { userId } });
}
