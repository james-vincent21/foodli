import "server-only";
import { db } from "@/server/db";
import { cancelUnpaidOrder } from "./checkout";

/**
 * Safety net for missed webhooks, run every few minutes by the worker: unpaid card orders older
 * than 45 minutes are cancelled (their portions freed) and lapsed promotion holds are released.
 */
export async function sweepExpired() {
  const cutoff = new Date(Date.now() - 45 * 60_000);
  const stale = await db.order.findMany({
    where: { paymentMethod: "STRIPE", paymentStatus: "UNPAID", createdAt: { lt: cutoff } },
    select: { id: true },
    take: 200,
  });
  for (const o of stale) await cancelUnpaidOrder(o.id);
  const holds = await db.promotionBooking.updateMany({
    where: { status: "PENDING_PAYMENT", holdExpiresAt: { lt: cutoff } },
    data: { status: "CANCELLED", holdExpiresAt: null },
  });
  return { orders: stale.length, holds: holds.count };
}
