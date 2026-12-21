import "server-only";
import { createAdapter } from "@socket.io/redis-adapter";
import type { Redis } from "ioredis";
import { Server } from "socket.io";
import { REALTIME_PATH, type ServerToClient } from "@/lib/realtime/events";
import { db } from "@/server/db";
import { ADMINS_ROOM } from "./index";

/**
 * The socket.io server, run inside the worker. Browsers sign in with their normal session cookie
 * (same site), the mobile app with its bearer token. Each connection joins its user's room, and
 * admins also join the admins room. Messages arrive from the web process through Redis.
 */
export function startRealtimeServer(redis: Redis) {
  const port = Number(process.env.REALTIME_PORT ?? 3030);
  const appUrl = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const extra = (process.env.REALTIME_ORIGINS ?? "").split(",").map((o) => o.trim().replace(/\/$/, "")).filter(Boolean);
  const origins = [...new Set([appUrl, appUrl.replace("://www.", "://"), "http://localhost:3000", ...extra])];

  const io = new Server<Record<string, never>, ServerToClient>(port, {
    path: REALTIME_PATH,
    cors: { origin: origins, credentials: true },
    adapter: createAdapter(redis.duplicate(), redis.duplicate()),
    pingInterval: 25_000,
    // Browsers don't apply CORS to websockets, so check the page's origin here. The mobile app sends none.
    allowRequest: (req, done) => {
      const origin = req.headers.origin;
      done(null, !origin || origins.includes(origin));
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = sessionToken(socket.handshake.headers.cookie, socket.handshake.auth?.token);
      const session = token
        ? await db.session.findUnique({ where: { token }, select: { expiresAt: true, user: { select: { id: true, role: true, banned: true } } } })
        : null;
      if (!session || session.expiresAt < new Date() || session.user.banned) return next(new Error("unauthorized"));
      socket.data.user = session.user;
      next();
    } catch (err) {
      next(err as Error);
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as { id: string; role: string };
    void socket.join(`user:${user.id}`);
    if (user.role === "ADMIN") void socket.join(ADMINS_ROOM);
  });

  console.info(`[realtime] socket.io on :${port}${REALTIME_PATH}`);
  return io;
}

/**
 * The session token from Better Auth's cookie ("<token>.<signature>", URL-encoded) or a bearer token.
 * The token itself is the secret that identifies the session, so it is looked up directly.
 */
function sessionToken(cookieHeader: string | undefined, bearer: unknown) {
  let raw: string | undefined;
  if (typeof bearer === "string" && bearer) raw = bearer;
  else if (cookieHeader) {
    for (const part of cookieHeader.split(";")) {
      const [name, ...rest] = part.trim().split("=");
      if (name === "better-auth.session_token" || name === "__Secure-better-auth.session_token") raw = rest.join("=");
    }
  }
  if (!raw) return null;
  return decodeURIComponent(raw).split(".")[0] || null;
}
