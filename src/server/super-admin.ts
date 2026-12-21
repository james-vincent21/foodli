import "server-only";

/**
 * Super admins are named by email in SUPER_ADMIN_EMAILS (comma separated). They become ADMIN as soon
 * as they sign in with that address verified (Google sign-in, or the email verification link), and
 * only they can make or remove other admins. Nobody can demote or block a super admin.
 */
const DEFAULT_SUPER_ADMINS = "xavierjames701@gmail.com";

export function superAdminEmails(): string[] {
  return (process.env.SUPER_ADMIN_EMAILS ?? DEFAULT_SUPER_ADMINS)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function isSuperAdminEmail(email: string | null | undefined) {
  return Boolean(email) && superAdminEmails().includes(email!.toLowerCase());
}

/** A super admin whose address is proven. An unverified sign-up with the same email gets nothing. */
export function isSuperAdmin(user: { email: string; emailVerified: boolean }) {
  return user.emailVerified && isSuperAdminEmail(user.email);
}
