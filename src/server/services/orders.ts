import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Role, VendorOrderStatus } from "@/generated/prisma/enums";
import { formatMoney } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { customerDeliverySelect } from "@/server/delivery/selects";
import { env } from "@/server/env";
import { notify } from "@/server/notifications";
import { inbox, live } from "@/server/realtime";

/**
 * The order state machine. Every status change of a vendor part goes through `changeStatus`,
 * which checks who may make it, records an event, handles refunds and settlement, and notifies.
 */

/** Who changes a status. SYSTEM is the courier integration (Parcelo webhooks and sync). */
export type Actor = { id: string; role: Role } | { id: null; role: "SYSTEM" };

const FLOW: Record<VendorOrderStatus, VendorOrderStatus[]> = {
  AWAITING_PAYMENT: ["PENDING", "CANCELLED"],
  PENDING: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["OUT_FOR_DELIVERY", "CANCELLED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
};

/** Which next statuses each role may set (admin may also correct statuses manually). */
const ROLE_MOVES: Record<Role, VendorOrderStatus[]> = {
  CUSTOMER: ["CANCELLED"], // only while PENDING, see below
  VENDOR: ["ACCEPTED", "REJECTED", "PREPARING", "READY"],
  DELIVERY: ["OUT_FOR_DELIVERY", "DELIVERED"],
  ADMIN: ["PENDING", "ACCEPTED", "REJECTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"],
};

/** Courier updates: collected (from any kitchen-side status) and delivered. */
const SYSTEM_MOVES: Partial<Record<VendorOrderStatus, VendorOrderStatus[]>> = {
  ACCEPTED: ["OUT_FOR_DELIVERY"],
  PREPARING: ["OUT_FOR_DELIVERY"],
  READY: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
};

export function allowedNext(status: VendorOrderStatus, role: Role | "SYSTEM"): VendorOrderStatus[] {
  if (role === "SYSTEM") return SYSTEM_MOVES[status] ?? [];
  if (role === "ADMIN") {
    // Manual correction: any live status, but never back out of a final one or into payment.
    if (status === "AWAITING_PAYMENT") return ["CANCELLED"];
    if (FLOW[status].length === 0) return [];
    return ROLE_MOVES.ADMIN.filter((s) => s !== status);
  }
  if (role === "CUSTOMER") return status === "PENDING" ? ["CANCELLED"] : [];
  return FLOW[status].filter((s) => ROLE_MOVES[role].includes(s));
}

const partInclude = {
  order: { include: { customer: { select: { id: true, name: true, email: true, phoneNumber: true } } } },
  vendor: { select: { id: true, userId: true, kitchenName: true } },
  items: true,
} satisfies Prisma.VendorOrderInclude;

export async function changeStatus(
  partId: string,
  next: VendorOrderStatus,
  actor: Actor,
  opts: { note?: string; reason?: string } = {},
) {
  const result = await db.$transaction(async (tx) => {
    // Row lock: two people pressing buttons at once cannot both move the same part.
    await tx.$queryRaw`SELECT id FROM "VendorOrder" WHERE id = ${partId} FOR UPDATE`;
    const part = await tx.vendorOrder.findUnique({ where: { id: partId }, include: partInclude });
    if (!part) throw new AppError("Order not found.", 404);

    if (actor.role === "VENDOR" && part.vendor.userId !== actor.id) throw new AppError("Not your order.", 403);
    if (actor.role === "CUSTOMER" && part.order.customerId !== actor.id) throw new AppError("Not your order.", 403);
    if (actor.role === "DELIVERY" && part.deliveryUserId && part.deliveryUserId !== actor.id) {
      throw new AppError("This delivery is assigned to someone else.", 403);
    }
    if (!allowedNext(part.status, actor.role).includes(next)) {
      throw new AppError(`Can't change an order from "${part.status}" to "${next}".`, 409);
    }

    const data: Prisma.VendorOrderUpdateInput = { status: next };
    if (next === "REJECTED") data.rejectReason = opts.reason?.slice(0, 300) || "Not available";
    if (next === "OUT_FOR_DELIVERY" && actor.role === "DELIVERY" && !part.deliveryUserId) {
      data.deliveryUser = { connect: { id: actor.id } };
    }
    if (next === "DELIVERED") {
      data.deliveredAt = new Date();
      data.settledAt = new Date(); // now counts towards the vendor's balance
      if (part.order.paymentMethod === "COD") data.cashCollected = true;
    }
    if ((next === "REJECTED" || next === "CANCELLED") && part.order.paymentStatus === "PAID") {
      data.refundStatus = "PENDING";
      data.refundAmount = part.subtotal;
    }

    await tx.vendorOrder.update({ where: { id: partId }, data });
    await tx.orderStatusEvent.create({
      data: { vendorOrderId: partId, status: next, note: opts.note || opts.reason || null, actorId: actor.id },
    });

    await syncOrderPayment(tx, part.orderId);
    return part;
  });

  await notifyStatus(result, next, opts.reason);
  // Everyone looking at this order sees it move, without reloading.
  live.changed([result.order.customerId, result.vendor.userId, result.deliveryUserId], ["orders"], { admins: true, ref: result.order.code });
  if ((next === "REJECTED" || next === "CANCELLED") && result.order.paymentStatus === "PAID") {
    await inbox.pushAdmins({ kind: "order", title: `Refund pending: ${result.order.code}`, body: `${result.vendor.kitchenName}'s part was ${next.toLowerCase()}.`, url: `/admin/orders/${result.order.code}` });
  }
  // Courier side effects (book a rider, cancel one). Loaded lazily: the delivery service uses this module.
  const { onPartStatusChanged } = await import("./delivery");
  await onPartStatusChanged(partId, next).catch((err) => console.error("[delivery]", err));
  return result;
}

/**
 * After a part changes: a COD order becomes PAID once every live part is delivered, and when every
 * part of a paid order is cancelled the delivery fee is refunded with the last part.
 */
async function syncOrderPayment(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { parts: true } });
  const live = order.parts.filter((p) => p.status !== "REJECTED" && p.status !== "CANCELLED");

  if (order.paymentMethod === "COD" && live.length > 0 && live.every((p) => p.status === "DELIVERED")) {
    await tx.order.update({ where: { id: orderId }, data: { paymentStatus: "PAID" } });
  }

  if (order.paymentStatus === "PAID" && order.paymentMethod === "STRIPE" && live.length === 0 && order.deliveryFee > 0) {
    // Everything was cancelled: add the delivery fee to one pending refund.
    const pending = order.parts.find((p) => p.refundStatus === "PENDING");
    const alreadyHasFee = order.parts.some((p) => p.refundAmount > p.subtotal);
    if (pending && !alreadyHasFee) {
      await tx.vendorOrder.update({
        where: { id: pending.id },
        data: { refundAmount: pending.refundAmount + order.deliveryFee },
      });
    }
  }
}

type PartWithOrder = Prisma.VendorOrderGetPayload<{ include: typeof partInclude }>;

async function notifyStatus(part: PartWithOrder, status: VendorOrderStatus, reason?: string) {
  const c = part.order.customer;
  const vars = {
    name: c.name.split(" ")[0],
    code: part.order.code,
    kitchen: part.vendor.kitchenName,
    reason: reason || "not available",
    url: `${env.appUrl}/orders/${part.order.code}`,
  };
  const to = { phone: part.order.phone || c.phoneNumber, email: c.email };
  const key = (
    {
      ACCEPTED: "part_accepted",
      REJECTED: "part_rejected",
      CANCELLED: "part_cancelled",
      OUT_FOR_DELIVERY: "part_out_for_delivery",
      DELIVERED: "part_delivered",
    } as const
  )[status as "ACCEPTED"];
  if (key) await notify(key, to, vars).catch((e) => console.error("[notify]", e));
  const title = INBOX_TITLE[status as "ACCEPTED"];
  if (title) {
    await inbox.push([c.id], {
      kind: "order",
      title: title(part.vendor.kitchenName),
      body: status === "REJECTED" ? `Order ${part.order.code}: ${vars.reason}` : `Order ${part.order.code}`,
      url: `/orders/${part.order.code}`,
    });
  }
}

/** The customer's bell, for each step that matters to them. */
const INBOX_TITLE: Partial<Record<VendorOrderStatus, (kitchen: string) => string>> = {
  ACCEPTED: (k) => `${k} accepted your order`,
  PREPARING: (k) => `${k} is cooking your food`,
  READY: (k) => `Your food from ${k} is ready`,
  OUT_FOR_DELIVERY: (k) => `Your food from ${k} is on the way`,
  DELIVERED: (k) => `Delivered: enjoy your food from ${k}`,
  REJECTED: (k) => `${k} couldn't take your order`,
  CANCELLED: (k) => `Your order from ${k} was cancelled`,
};

/** Tells the customer the order is placed and each cook about their part. */
export async function notifyOrderPlaced(orderId: string) {
  const order = await db.order.findUniqueOrThrow({
    where: { id: orderId },
    include: {
      customer: true,
      parts: { include: { items: true, vendor: { include: { user: { select: { email: true } } } } } },
    },
  });
  await notify(
    "order_placed",
    { phone: order.phone, email: order.customer.email },
    {
      name: order.customer.name.split(" ")[0],
      code: order.code,
      total: formatMoney(order.total, order.currency),
      url: `${env.appUrl}/orders/${order.code}`,
    },
  );
  for (const part of order.parts) {
    await notify(
      "vendor_new_order",
      { phone: part.vendor.phone, email: part.vendor.email ?? part.vendor.user.email },
      {
        kitchen: part.vendor.kitchenName,
        code: order.code,
        items: part.items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
        readyBy: part.readyBy ? formatDateTime(part.readyBy) : "ASAP",
        url: `${env.appUrl}/vendor/orders`,
      },
    );
    await inbox.push([part.vendor.userId], {
      kind: "order",
      title: `New order ${order.code}`,
      body: part.items.map((i) => `${i.quantity}× ${i.name}`).join(", "),
      url: "/vendor/orders",
    });
  }
  await inbox.pushAdmins({ kind: "order", title: `New order ${order.code}`, body: `${formatMoney(order.total, order.currency)} · ${order.zoneName}`, url: `/admin/orders/${order.code}` });
  live.changed([order.customerId, ...order.parts.map((p) => p.vendor.userId)], ["orders"], { admins: true, ref: order.code });
}

// ───────────────────────────── Reads ─────────────────────────────

export const orderDetailInclude = {
  zone: true,
  customer: { select: { id: true, name: true, email: true, phoneNumber: true } },
  parts: {
    orderBy: { createdAt: "asc" },
    include: {
      vendor: { select: { id: true, slug: true, kitchenName: true, phone: true, address: true } },
      items: true,
      events: { orderBy: { createdAt: "asc" }, include: { actor: { select: { name: true, role: true } } } },
      review: true,
      deliveryUser: { select: { id: true, name: true, phoneNumber: true } },
      // The current Parcelo delivery, if any (rider, tracking link, delivery code).
      deliveries: { orderBy: { attempt: "desc" }, take: 1, select: customerDeliverySelect },
    },
  },
} satisfies Prisma.OrderInclude;

export type OrderDetail = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

export async function getCustomerOrder(code: string, customerId: string) {
  return db.order.findFirst({ where: { code, customerId }, include: orderDetailInclude });
}

export async function listCustomerOrders(customerId: string) {
  return db.order.findMany({
    where: { customerId, placedAt: { not: null } },
    orderBy: { createdAt: "desc" },
    include: { parts: { include: { vendor: { select: { kitchenName: true } }, items: true, review: { select: { id: true } } } } },
    take: 100,
  });
}

/** One word for a whole order, from its parts. */
export function overallStatus(parts: { status: VendorOrderStatus }[]): VendorOrderStatus {
  const live = parts.filter((p) => p.status !== "REJECTED" && p.status !== "CANCELLED");
  if (live.length === 0) return parts.some((p) => p.status === "REJECTED") ? "REJECTED" : "CANCELLED";
  const order: VendorOrderStatus[] = [
    "AWAITING_PAYMENT",
    "PENDING",
    "ACCEPTED",
    "PREPARING",
    "READY",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ];
  // The least advanced live part describes the order.
  return live.reduce((min, p) => (order.indexOf(p.status) < order.indexOf(min) ? p.status : min), live[0].status);
}
