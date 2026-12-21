import "server-only";
import { Queue } from "bullmq";
import { db } from "@/server/db";
import { getRedis } from "@/server/redis";
import { sendEmail, sendSms } from "./providers";

export const NOTIFY_QUEUE = "notifications";

const globalForQueue = globalThis as unknown as { notifyQueue?: Queue };

function getQueue() {
  const connection = getRedis();
  if (!connection) return null;
  globalForQueue.notifyQueue ??= new Queue(NOTIFY_QUEUE, { connection });
  return globalForQueue.notifyQueue;
}

/** Sends one stored notification. Used by the worker, and inline when there is no Redis. */
export async function deliverNotification(id: string) {
  const n = await db.notification.findUnique({ where: { id } });
  if (!n || n.status === "SENT") return;
  try {
    if (n.channel === "SMS") await sendSms({ to: n.to, text: n.body });
    else await sendEmail({ to: n.to, subject: n.subject ?? "Foodli", text: n.body });
    await db.notification.update({
      where: { id },
      data: { status: "SENT", sentAt: new Date(), attempts: { increment: 1 }, error: null },
    });
  } catch (err) {
    await db.notification.update({
      where: { id },
      data: { status: "FAILED", attempts: { increment: 1 }, error: String(err).slice(0, 500) },
    });
    throw err;
  }
}

/**
 * Stores the message and hands it to the worker, so checkout and status updates never wait on
 * an SMS or email provider.
 */
export async function enqueue(msg: { channel: "SMS" | "EMAIL"; to: string; subject?: string; body: string }) {
  if (!msg.to) return;
  const n = await db.notification.create({ data: msg });
  const queue = getQueue();
  if (queue) {
    await queue.add("send", { id: n.id }, { attempts: 5, backoff: { type: "exponential", delay: 10_000 }, removeOnComplete: 1000, removeOnFail: 5000 });
  } else {
    // Dev without Redis: send after the response, never blocking the request.
    setTimeout(() => deliverNotification(n.id).catch((e) => console.error("[notify]", e)), 0);
  }
}
