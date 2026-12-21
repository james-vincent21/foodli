import "server-only";
import IORedis, { type Redis } from "ioredis";

const globalForRedis = globalThis as unknown as { redis?: Redis | null };

/** Shared Redis connection, or null when REDIS_URL is not set (dev without Redis). */
export function getRedis(): Redis | null {
  if (globalForRedis.redis !== undefined) return globalForRedis.redis;
  const url = process.env.REDIS_URL;
  globalForRedis.redis = url ? new IORedis(url, { maxRetriesPerRequest: null, lazyConnect: false }) : null;
  return globalForRedis.redis;
}
