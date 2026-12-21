import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth/server";
import { safeRedirectPath } from "@/lib/auth/redirect";
import { loadUser } from "@/server/auth";
import { db } from "@/server/db";

const HOME: Record<string, string> = { ADMIN: "/admin", VENDOR: "/vendor", DELIVERY: "/delivery" };

/**
 * Every sign-in (email, mobile code, Google) lands here. The account decides where to go:
 * admins to the admin panel, cooks to their kitchen, delivery staff to deliveries, customers home.
 * A specific ?next= page (e.g. checkout) wins. ?as=chef sends a new cook to the kitchen application.
 */
export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const next = safeRedirectPath(params.get("next") ?? undefined, "");
  const go = (path: string) => NextResponse.redirect(new URL(path, req.url));

  const session = await auth.api.getSession({ headers: req.headers });
  const user = session ? await loadUser(session.user.id) : null;
  if (!user) return go(`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`);

  const vendor = user.role === "CUSTOMER" ? await db.vendor.findUnique({ where: { userId: user.id }, select: { id: true } }) : null;
  const wantsKitchen = params.get("as") === "chef" && user.role === "CUSTOMER";

  if (wantsKitchen) return go(vendor ? "/vendor" : "/become-a-cook");
  if (next) return go(next);
  if (HOME[user.role]) return go(HOME[user.role]);
  return go(vendor ? "/vendor" : "/");
}
