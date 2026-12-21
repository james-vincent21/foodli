import "./load-env";
/**
 * Background worker: runs the socket.io server for live updates, sends queued SMS and email,
 * books Parcelo riders, keeps deliveries in sync, and sweeps expired payments.
 * Run with: npm run worker   (production: the "worker" service in docker-compose.yml)
 */
import { Worker } from "bullmq";
import { db } from "@/server/db";
import { DELIVERY_QUEUE, type DeliveryJob } from "@/server/delivery/queue";
import { deliverNotification, NOTIFY_QUEUE } from "@/server/notifications/queue";
import { startRealtimeServer } from "@/server/realtime/socket-server";
import { getRedis } from "@/server/redis";
import { runDeliveryJob, syncActiveDeliveries } from "@/server/services/delivery";
import { sweepExpired } from "@/server/services/maintenance";

const connection = getRedis();
if (!connection) {
  console.error("REDIS_URL is not set; the worker needs Redis.");
  process.exit(1);
}

// Live updates: the socket.io server browsers and the app connect to.
const realtime = startRealtimeServer(connection);

const worker = new Worker(NOTIFY_QUEUE, async (job) => deliverNotification(job.data.id as string), {
  connection,
  concurrency: 5,
});
worker.on("failed", (job, err) => console.error(`[worker] notification ${job?.data.id} failed (attempt ${job?.attemptsMade}):`, err.message));
worker.on("completed", (job) => console.info(`[worker] sent notification ${job.data.id}`));

// Parcelo bookings: retried with backoff when Parcelo is busy or down.
const deliveries = new Worker<DeliveryJob>(DELIVERY_QUEUE, async (job) => runDeliveryJob(job.data), { connection, concurrency: 3 });
deliveries.on("failed", (job, err) => console.error(`[worker] delivery ${job?.data.kind} ${job?.data.deliveryId} failed (attempt ${job?.attemptsMade}):`, err.message));
deliveries.on("completed", (job) => console.info(`[worker] delivery ${job.data.kind} ${job.data.deliveryId} done`));

async function sweep() {
  try {
    const r = await sweepExpired();
    if (r.orders || r.holds) console.info(`[worker] swept ${r.orders} unpaid orders, ${r.holds} promotion holds`);
  } catch (e) {
    console.error("[worker] sweep failed", e);
  }
}

/** Safety net for missed Parcelo webhooks, and bookings that are still waiting: every minute. */
let syncing = false;
async function syncDeliveries() {
  if (syncing) return;
  syncing = true;
  try {
    const d = await syncActiveDeliveries();
    if (d.booked || d.polled || d.failed) console.info(`[worker] deliveries: ${d.booked} booked, ${d.polled} polled, ${d.failed} failed`);
  } catch (e) {
    console.error("[worker] delivery sync failed", e);
  } finally {
    syncing = false;
  }
}

const timer = setInterval(sweep, 5 * 60_000);
const deliveryTimer = setInterval(syncDeliveries, 60_000);
void sweep();
void syncDeliveries();

console.info("[worker] running");

async function shutdown() {
  clearInterval(timer);
  clearInterval(deliveryTimer);
  await worker.close();
  await deliveries.close();
  await realtime.close();
  await db.$disconnect();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
