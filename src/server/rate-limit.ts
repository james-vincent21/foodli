import "server-only";
import { getRedis } from "./redis";

// INCR + EXPIRE in one atomic step. Returns [count, ttl].
const CONSUME = `
local c = redis.call('INCR', KEYS[1])
if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
return {c, redis.call('TTL', KEYS[1])}
`;

const memory = new Map<string, { count: number; resetAt: number }>();

/** Fixed-window limiter backed by Redis (in-memory fallback for local dev). */
export async function consume(key: string, rule: { window: number; max: number }) {
  const redis = getRedis();
  if (redis) {
    const [count, ttl] = (await redis.eval(CONSUME, 1, `rl:${key}`, rule.window)) as [number, number];
    return count <= rule.max
      ? { allowed: true, retryAfter: null }
      : { allowed: false, retryAfter: Math.max(ttl, 1) };
  }
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.resetAt <= now) {
    memory.set(key, { count: 1, resetAt: now + rule.window * 1000 });
    return { allowed: true, retryAfter: null };
  }
  entry.count++;
  return entry.count <= rule.max
    ? { allowed: true, retryAfter: null }
    : { allowed: false, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
}
