/**
 * Accepts only same-site relative paths for post-login redirects, so `?next=` cannot be
 * used to send people to another site (open redirect).
 */
export function safeRedirectPath(value: unknown, fallback = "/account") {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
