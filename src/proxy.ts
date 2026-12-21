import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Fast, optimistic check: send visitors without a session cookie to /login.
 * Pages still verify the session (and role) on the server, since a cookie can be stale or forged.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    // The site's public address: behind nginx, request.url is the app's own (http://localhost:3000).
    const url = new URL("/login", process.env.APP_URL || process.env.BETTER_AUTH_URL || request.url);
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/account/:path*", "/orders/:path*", "/checkout", "/vendor/:path*", "/admin/:path*", "/delivery/:path*"],
};
