import "server-only";
import { customAlphabet } from "nanoid";
import { z } from "zod";
import type { PaymentMethod } from "@/generated/prisma/enums";
import { formatDateTime, localDay } from "@/lib/time";
import type { CurrentUser } from "@/server/auth";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { env, stripeEnabled } from "@/server/env";
import { getSettings } from "@/server/settings";
import { getStripe } from "@/server/stripe";
import { portionsUsed } from "./catalog";
import { notifyOrderPlaced } from "./orders";

export const checkoutSchema = z.object({
  items: z
    .array(z.object({ menuItemId: z.string().min(1), quantity: z.number().int().min(1).max(50) }))
    .min(1, "Your cart is empty.")
    .max(60),
  addressId: z.string().min(1, "Choose a delivery address."),
  scheduledFor: z.coerce.date().nullish(), // null = as soon as possible
  paymentMethod: z.enum(["COD", "STRIPE"]),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;

const orderCode = customAlphabet("23456789ABCDEFGHJKLMNPQRSTUVWXYZ", 6);

/** Prices a cart against the database: the client's prices are never trusted. */
export async function quoteCart(items: { menuItemId: string; quantity: number }[], zoneId?: string | null) {
  const ids = [...new Set(items.map((i) => i.menuItemId))];
  const menu = await db.menuItem.findMany({
    where: { id: { in: ids } },
    include: { vendor: { include: { zones: true } } },
  });
  const byId = new Map(menu.map((m) => [m.id, m]));
  const settings = await getSettings();
  const zone = zoneId ? await db.zone.findUnique({ where: { id: zoneId } }) : null;

  const lines = items.flatMap((i) => {
    const m = byId.get(i.menuItemId);
    if (!m) return [];
    const problem = !m.isAvailable || m.archived
      ? "No longer available"
      : m.vendor.status !== "APPROVED" || !m.vendor.isOpen
        ? "Kitchen is not taking orders"
        : zone && !m.vendor.zones.some((z) => z.zoneId === zone.id)
          ? "Doesn't deliver to your zone"
          : null;
    return [{ ...i, name: m.name, price: m.price, vendorId: m.vendorId, kitchenName: m.vendor.kitchenName, problem }];
  });

  const itemsTotal = lines.filter((l) => !l.problem).reduce((s, l) => s + l.price * l.quantity, 0);
  const deliveryFee = zone ? zone.deliveryFee : 0;
  return { lines, itemsTotal, deliveryFee, total: itemsTotal + deliveryFee, currency: settings.currency };
}

export async function placeOrder(user: CurrentUser, raw: unknown) {
  const input = checkoutSchema.parse(raw);
  if (input.paymentMethod === "STRIPE" && !stripeEnabled()) {
    throw new AppError("Card payments are not available right now. Please choose cash on delivery.");
  }

  const address = await db.address.findFirst({
    where: { id: input.addressId, userId: user.id },
    include: { zone: { include: { city: true } } },
  });
  if (!address || !address.zone.active) throw new AppError("Choose a valid delivery address.");

  const settings = await getSettings();
  const now = new Date();
  if (input.scheduledFor && input.scheduledFor.getTime() > now.getTime() + 14 * 86400_000) {
    throw new AppError("You can schedule up to 14 days ahead.");
  }

  // Merge duplicate lines.
  const qty = new Map<string, number>();
  for (const i of input.items) qty.set(i.menuItemId, (qty.get(i.menuItemId) ?? 0) + i.quantity);
  const ids = [...qty.keys()];

  const order = await db.$transaction(
    async (tx) => {
      // Lock the dishes so two checkouts can't both take the last portions.
      await tx.$queryRaw`SELECT id FROM "MenuItem" WHERE id = ANY(${ids}) FOR UPDATE`;
      const items = await tx.menuItem.findMany({
        where: { id: { in: ids } },
        include: { vendor: { include: { zones: true } } },
      });
      if (items.length !== ids.length) throw new AppError("Some dishes in your cart no longer exist. Please review your cart.");

      // Group by vendor: one part per kitchen.
      const byVendor = new Map<string, typeof items>();
      for (const item of items) {
        const v = item.vendor;
        if (item.archived || !item.isAvailable) throw new AppError(`"${item.name}" is not available any more.`);
        if (v.status !== "APPROVED" || !v.isOpen) throw new AppError(`${v.kitchenName} is not taking orders right now.`);
        if (!v.zones.some((z) => z.zoneId === address.zoneId)) {
          throw new AppError(`${v.kitchenName} doesn't deliver to ${address.zone.name}.`);
        }
        byVendor.set(v.id, [...(byVendor.get(v.id) ?? []), item]);
      }

      // When each part must be ready: the scheduled time, or now plus the kitchen's notice time.
      const parts = [...byVendor.values()].map((vendorItems) => {
        const v = vendorItems[0].vendor;
        const earliest = new Date(now.getTime() + v.minNoticeMins * 60_000);
        if (input.scheduledFor && input.scheduledFor < earliest) {
          throw new AppError(
            `${v.kitchenName} needs ${v.minNoticeMins} minutes' notice. Choose ${formatDateTime(earliest)} or later.`,
          );
        }
        const readyBy = input.scheduledFor ?? earliest;
        return { vendor: v, items: vendorItems, readyBy, portionDate: localDay(readyBy) };
      });

      // Daily portion limits.
      for (const part of parts) {
        const limited = part.items.filter((i) => i.dailyLimit != null);
        const used = await portionsUsed(limited.map((i) => i.id), part.portionDate, tx);
        for (const item of limited) {
          const left = item.dailyLimit! - (used.get(item.id) ?? 0);
          if (qty.get(item.id)! > left) {
            throw new AppError(
              left > 0 ? `Only ${left} portion(s) of "${item.name}" left for that day.` : `"${item.name}" is sold out for that day.`,
            );
          }
        }
      }

      const isCod = input.paymentMethod === "COD";
      let itemsTotal = 0;
      const partData = parts.map((p) => {
        const subtotal = p.items.reduce((s, i) => s + i.price * qty.get(i.id)!, 0);
        itemsTotal += subtotal;
        const commissionAmount = Math.round((subtotal * settings.commissionRate) / 100);
        const platformCharge = settings.platformCharge;
        return {
          vendorId: p.vendor.id,
          status: isCod ? ("PENDING" as const) : ("AWAITING_PAYMENT" as const),
          subtotal,
          commissionRate: settings.commissionRate,
          commissionAmount,
          platformCharge,
          vendorEarning: subtotal - commissionAmount - platformCharge,
          readyBy: p.readyBy,
          items: {
            create: p.items.map((i) => ({
              menuItemId: i.id,
              name: i.name,
              unitPrice: i.price,
              quantity: qty.get(i.id)!,
              portionDate: p.portionDate,
            })),
          },
          events: { create: { status: isCod ? ("PENDING" as const) : ("AWAITING_PAYMENT" as const), actorId: user.id } },
        };
      });

      return tx.order.create({
        data: {
          code: `HP-${orderCode()}`,
          customerId: user.id,
          zoneId: address.zoneId,
          recipient: address.recipient,
          phone: address.phone,
          addressLine: address.line1,
          addressPostcode: address.postcode,
          addressNotes: address.notes,
          zoneName: address.zone.name,
          cityName: address.zone.city.name,
          scheduledFor: input.scheduledFor ?? null,
          itemsTotal,
          deliveryFee: address.zone.deliveryFee,
          total: itemsTotal + address.zone.deliveryFee,
          currency: settings.currency,
          paymentMethod: input.paymentMethod as PaymentMethod,
          placedAt: isCod ? now : null,
          parts: { create: partData },
        },
        include: { parts: { include: { items: true, vendor: { select: { kitchenName: true } } } } },
      });
    },
    { isolationLevel: "ReadCommitted", timeout: 15_000 },
  );

  if (order.paymentMethod === "COD") {
    await notifyOrderPlaced(order.id).catch((e) => console.error("[notify]", e));
    return { order, redirectUrl: `/orders/${order.code}?placed=1` };
  }

  // Card: one Stripe Checkout for the whole order. The webhook confirms it.
  const stripe = getStripe();
  const currency = order.currency.toLowerCase();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    client_reference_id: order.id,
    customer_email: user.email.endsWith("@phone.foodli.local") ? undefined : user.email,
    metadata: { kind: "order", orderId: order.id },
    payment_intent_data: { metadata: { kind: "order", orderId: order.id, code: order.code } },
    expires_at: Math.floor(Date.now() / 1000) + 30 * 60,
    line_items: [
      ...order.parts.flatMap((p) =>
        p.items.map((i) => ({
          quantity: i.quantity,
          price_data: {
            currency,
            unit_amount: i.unitPrice,
            product_data: { name: `${i.name} · ${p.vendor.kitchenName}` },
          },
        })),
      ),
      ...(order.deliveryFee > 0
        ? [{ quantity: 1, price_data: { currency, unit_amount: order.deliveryFee, product_data: { name: `Delivery to ${order.zoneName}` } } }]
        : []),
    ],
    success_url: `${env.appUrl}/orders/${order.code}?placed=1`,
    cancel_url: `${env.appUrl}/checkout?cancelled=${order.code}`,
  });
  await db.order.update({ where: { id: order.id }, data: { stripeSessionId: session.id } });
  return { order, redirectUrl: session.url! };
}

/** Webhook: Stripe confirmed the payment. Idempotent. */
export async function markOrderPaid(orderId: string, paymentIntentId: string | null) {
  const updated = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { parts: true } });
    if (!order || order.paymentStatus === "PAID" || order.placedAt) return null;
    await tx.order.update({
      where: { id: orderId },
      data: { paymentStatus: "PAID", placedAt: new Date(), stripePaymentIntentId: paymentIntentId },
    });
    for (const p of order.parts.filter((p) => p.status === "AWAITING_PAYMENT")) {
      await tx.vendorOrder.update({ where: { id: p.id }, data: { status: "PENDING" } });
      await tx.orderStatusEvent.create({ data: { vendorOrderId: p.id, status: "PENDING", note: "Paid by card" } });
    }
    return order;
  });
  if (updated) await notifyOrderPlaced(orderId).catch((e) => console.error("[notify]", e));
}

/** Webhook or sweeper: the Stripe Checkout expired or failed. Frees the reserved portions. */
export async function cancelUnpaidOrder(orderId: string) {
  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { parts: true } });
    if (!order || order.paymentStatus === "PAID") return;
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "FAILED" } });
    for (const p of order.parts.filter((p) => p.status === "AWAITING_PAYMENT")) {
      await tx.vendorOrder.update({ where: { id: p.id }, data: { status: "CANCELLED" } });
      await tx.orderStatusEvent.create({ data: { vendorOrderId: p.id, status: "CANCELLED", note: "Payment not completed" } });
    }
  });
}
