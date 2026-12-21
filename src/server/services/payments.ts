import "server-only";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { getStripe } from "@/server/stripe";

/**
 * Admin refunds a cancelled or rejected part of a card-paid order. Partial Stripe refund of that
 * part only; the rest of the order is untouched.
 */
export async function refundPart(partId: string, adminId: string) {
  const part = await db.vendorOrder.findUnique({ where: { id: partId }, include: { order: true } });
  if (!part) throw new AppError("Order part not found.", 404);
  if (part.refundStatus !== "PENDING") throw new AppError("This part has no pending refund.");
  if (part.order.paymentMethod !== "STRIPE" || !part.order.stripePaymentIntentId) {
    throw new AppError("Only card payments can be refunded through Stripe.");
  }

  const refund = await getStripe().refunds.create(
    {
      payment_intent: part.order.stripePaymentIntentId,
      amount: part.refundAmount,
      metadata: { orderId: part.orderId, partId: part.id },
    },
    { idempotencyKey: `refund-${part.id}` },
  );

  await db.$transaction(async (tx) => {
    await tx.vendorOrder.update({
      where: { id: part.id },
      data: { refundStatus: "REFUNDED", stripeRefundId: refund.id },
    });
    await tx.orderStatusEvent.create({
      data: { vendorOrderId: part.id, status: part.status, note: `Refunded ${part.refundAmount / 100} by card`, actorId: adminId },
    });
    const parts = await tx.vendorOrder.findMany({ where: { orderId: part.orderId } });
    const refunded = parts.filter((p) => p.refundStatus === "REFUNDED").reduce((s, p) => s + p.refundAmount, 0);
    await tx.order.update({
      where: { id: part.orderId },
      data: { paymentStatus: refunded >= part.order.total ? "REFUNDED" : "PARTIALLY_REFUNDED" },
    });
  });
}

/** For COD orders or refunds made outside Stripe (e.g. bank transfer): admin records it by hand. */
export async function markRefundedManually(partId: string, adminId: string, note: string) {
  const part = await db.vendorOrder.findUnique({ where: { id: partId } });
  if (!part || part.refundStatus !== "PENDING") throw new AppError("This part has no pending refund.");
  await db.$transaction([
    db.vendorOrder.update({ where: { id: partId }, data: { refundStatus: "REFUNDED" } }),
    db.orderStatusEvent.create({
      data: { vendorOrderId: partId, status: part.status, note: `Refund recorded manually: ${note}`.slice(0, 300), actorId: adminId },
    }),
  ]);
}
