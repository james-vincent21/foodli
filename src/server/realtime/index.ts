import "server-only";
import { Emitter } from "@socket.io/redis-emitter";
import type { InboxItem, ServerToClient, Topic } from "@/lib/realtime/events";
import { db } from "@/server/db";
import { getRedis } from "@/server/redis";

/**
 * Live updates. Anything that changes data calls `live.changed(...)` or `inbox.push(...)`; the message
 * goes through Redis to the socket.io server (run by the worker), which passes it to the signed-in
 * browsers and apps of those users. Without Redis it does nothing: pages still refresh on their own.
 */

const g = globalThis as unknown as { ioEmitter?: Emitter<ServerToClient> | null };

function emitter() {
  if (g.ioEmitter !== undefined) return g.ioEmitter;
  const redis = getRedis();
  g.ioEmitter = redis ? new Emitter<ServerToClient>(redis) : null;
  return g.ioEmitter;
}

const rooms = (userIds: (string | null | undefined)[]) => [...new Set(userIds.filter((id): id is string => Boolean(id)))].map((id) => `user:${id}`);

export const ADMINS_ROOM = "admins";

export const live = {
  /** Tells these users (and, with `admins`, every admin) that data they see changed. */
  changed(userIds: (string | null | undefined)[], topics: Topic[], opts: { admins?: boolean; ref?: string } = {}) {
    const io = emitter();
    if (!io) return;
    const to = [...rooms(userIds), ...(opts.admins ? [ADMINS_ROOM] : [])];
    if (to.length) io.to(to).emit("data:changed", { topics, ref: opts.ref });
  },
};

type NewItem = { kind: string; title: string; body?: string; url?: string | null };

const toItem = (n: { id: string; kind: string; title: string; body: string; url: string | null; readAt: Date | null; createdAt: Date }): InboxItem => ({
  ...n,
  readAt: n.readAt?.toISOString() ?? null,
  createdAt: n.createdAt.toISOString(),
});

export const inbox = {
  /** Adds a bell notification for each user and sends it to them live. Never throws: a notice is not worth failing an order. */
  async push(userIds: (string | null | undefined)[], item: NewItem) {
    const ids = [...new Set(userIds.filter((id): id is string => Boolean(id)))];
    if (!ids.length) return;
    try {
      const created = await db.$transaction(
        ids.map((userId) =>
          db.userNotification.create({
            data: { userId, kind: item.kind, title: item.title.slice(0, 160), body: (item.body ?? "").slice(0, 500), url: item.url ?? null },
          }),
        ),
      );
      const io = emitter();
      for (const n of created) io?.to(`user:${n.userId}`).emit("notification:new", toItem(n));
    } catch (err) {
      console.error("[inbox]", err);
    }
  },
  /** The same, for every admin. */
  async pushAdmins(item: NewItem) {
    const admins = await db.user.findMany({ where: { role: "ADMIN", banned: false }, select: { id: true } }).catch(() => []);
    await inbox.push(admins.map((a) => a.id), item);
  },
  async list(userId: string, take = 20) {
    const [items, unread] = await Promise.all([
      db.userNotification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take }),
      db.userNotification.count({ where: { userId, readAt: null } }),
    ]);
    return { unread, items: items.map(toItem) };
  },
  /** Marks some (or, with no ids, all) of a user's notifications read. */
  async markRead(userId: string, ids?: string[]) {
    await db.userNotification.updateMany({
      where: { userId, readAt: null, ...(ids?.length ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() },
    });
    live.changed([userId], ["notifications"]);
  },
};
