import "server-only";
import { z } from "zod";
import { db } from "@/server/db";
import { live } from "@/server/realtime";

/**
 * Live position of foodli's own riders. The app sends it, also from the background, only while the
 * rider is carrying an order; the customer of that order and admins can see it. Parcelo riders have
 * Parcelo's own tracking page.
 */

const FRESH_MS = 10 * 60_000;

export const locationSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(100_000).nullish(),
  heading: z.number().min(0).max(360).nullish(),
});

/** Saves the rider's position. False when they carry nothing: the app must then stop sending. */
export async function saveRiderLocation(userId: string, raw: unknown) {
  const point = locationSchema.parse(raw);
  const carrying = await db.vendorOrder.findMany({
    where: { deliveryUserId: userId, status: "OUT_FOR_DELIVERY" },
    select: { order: { select: { customerId: true } } },
  });
  if (!carrying.length) {
    await db.riderLocation.deleteMany({ where: { userId } });
    return false;
  }
  const data = { lat: point.lat, lng: point.lng, accuracy: point.accuracy ?? null, heading: point.heading ?? null };
  await db.riderLocation.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  live.changed(carrying.map((p) => p.order.customerId), ["location"], { admins: true });
  return true;
}

/** Forgets the position once the rider has nothing left to deliver. */
export async function forgetIfDone(userId: string) {
  const left = await db.vendorOrder.count({ where: { deliveryUserId: userId, status: "OUT_FOR_DELIVERY" } });
  if (!left) await db.riderLocation.deleteMany({ where: { userId } });
}

export const isFresh = (l: { updatedAt: Date } | null | undefined) => Boolean(l && Date.now() - l.updatedAt.getTime() < FRESH_MS);

const view = { lat: true, lng: true, accuracy: true, heading: true, updatedAt: true } as const;

/** Recent positions of these riders, by user id. */
export async function riderLocations(userIds: string[]) {
  if (!userIds.length) return new Map<string, never>();
  const rows = await db.riderLocation.findMany({ where: { userId: { in: userIds } }, select: { userId: true, ...view } });
  return new Map(rows.filter(isFresh).map(({ userId, ...l }) => [userId, l]));
}

/** Everyone on the road now, for admins. */
export async function ridersOnTheRoad() {
  const parts = await db.vendorOrder.findMany({
    where: { status: "OUT_FOR_DELIVERY", deliveryUserId: { not: null } },
    select: { order: { select: { code: true } }, deliveryUser: { select: { id: true, name: true, phoneNumber: true, location: { select: view } } } },
  });
  type Rider = NonNullable<(typeof parts)[number]["deliveryUser"]> & { codes: string[] };
  const riders = new Map<string, Rider>();
  for (const { order, deliveryUser: u } of parts) {
    if (!u) continue;
    const r = riders.get(u.id) ?? { ...u, location: isFresh(u.location) ? u.location : null, codes: [] };
    if (!r.codes.includes(order.code)) r.codes.push(order.code);
    riders.set(u.id, r);
  }
  return [...riders.values()];
}
