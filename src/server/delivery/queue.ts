import "server-only";
import { Queue } from "bullmq";
import { getRedis } from "@/server/redis";

/**
 * Courier jobs (booking a Parcelo rider) run in the worker, so a cook pressing "Ready" never waits
 * on Parcelo. The worker retries a job when Parcelo is busy or down.
 */
export const DELIVERY_QUEUE = "deliveries";

export type DeliveryJob = { kind: "book"; deliveryId: string };

const globalForQueue = globalThis as unknown as { deliveryQueue?: Queue };

function getQueue() {
  const connection = getRedis();
  if (!connection) return null;
  globalForQueue.deliveryQueue ??= new Queue(DELIVERY_QUEUE, { connection });
  return globalForQueue.deliveryQueue;
}

/** Queues a job, or (dev without Redis) runs it right after the response. */
export async function queueDeliveryJob(job: DeliveryJob, run: (job: DeliveryJob) => Promise<unknown>) {
  const queue = getQueue();
  if (queue) {
    await queue.add(job.kind, job, {
      jobId: `${job.kind}-${job.deliveryId}`,
      attempts: 6,
      backoff: { type: "exponential", delay: 15_000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    });
  } else {
    setTimeout(() => run(job).catch((e) => console.error("[delivery]", e)), 0);
  }
}
