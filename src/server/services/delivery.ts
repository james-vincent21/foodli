import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import type { DeliveryStatus, VendorOrderStatus } from "@/generated/prisma/enums";
import { db } from "@/server/db";
import { parcelo, ParceloError, parceloConfigured, parceloTestMode, PARCEL_TYPES, type NewParcel, type ParcelType, type ParceloParcel } from "@/server/delivery/parcelo";
import { queueDeliveryJob, type DeliveryJob } from "@/server/delivery/queue";
import { env } from "@/server/env";
import { AppError } from "@/server/errors";
import { normalizeUkPostcode } from "@/lib/postcode";
import { notify } from "@/server/notifications";
import { inbox, live } from "@/server/realtime";
import { getSettings } from "@/server/settings";
import { changeStatus } from "./orders";

export { customerDeliverySelect, vendorDeliverySelect } from "@/server/delivery/selects";

/**
 * Courier deliveries through Parcelo (https://www.parcelo.uk). Each vendor part gets its own parcel:
 * pickup at the kitchen, drop at the customer. Parcelo's riders move it on, Parcelo tells us by
 * webhook (and the worker polls as a safety net), and we move the order along with it.
 */

const SYSTEM = { id: null, role: "SYSTEM" } as const;

/** Kitchen-side statuses in the order a cook moves through them; the booking trigger is one of them. */
const KITCHEN_FLOW: VendorOrderStatus[] = ["ACCEPTED", "PREPARING", "READY"];
export const BOOK_ON_OPTIONS = ["ACCEPTED", "PREPARING", "READY", "MANUAL"] as const;
export type BookOn = (typeof BOOK_ON_OPTIONS)[number];

/** A delivery that is still going (or done): a part never gets a second one while one of these exists. */
export const LIVE_DELIVERY: DeliveryStatus[] = ["BOOKING", "PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT", "DELIVERED"];
/** Parcelo is still moving these, so the worker keeps them in sync. */
const MOVING: DeliveryStatus[] = ["PENDING", "ASSIGNED", "PICKED_UP", "IN_TRANSIT"];
/** Parcelo lets a partner cancel only before the rider has the parcel. */
export const CANCELLABLE: DeliveryStatus[] = ["BOOKING", "PENDING", "ASSIGNED"];

const RANK: Record<DeliveryStatus, number> = {
  BOOKING: 0,
  FAILED: 0,
  PENDING: 1,
  ASSIGNED: 2,
  PICKED_UP: 3,
  IN_TRANSIT: 4,
  DELIVERED: 5,
  CANCELLED: 5,
};

export const DELIVERY_STATUS_LABEL: Record<DeliveryStatus, string> = {
  BOOKING: "Booking a rider",
  PENDING: "Finding a rider",
  ASSIGNED: "Rider on the way to the kitchen",
  PICKED_UP: "Collected from the kitchen",
  IN_TRANSIT: "On the way to you",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  FAILED: "Booking failed",
};

// ───────────────────────────── Hook from the order state machine ─────────────────────────────

/** Called after every part status change: books a rider at the chosen step, cancels one when the part is cancelled. */
export async function onPartStatusChanged(partId: string, next: VendorOrderStatus) {
  if (next === "CANCELLED" || next === "REJECTED") {
    const live = await db.delivery.findMany({ where: { vendorOrderId: partId, status: { in: CANCELLABLE } } });
    for (const d of live) {
      await cancelDelivery(d.id, "The order was cancelled.").catch((err) => console.error("[delivery] cancel", err));
    }
    return;
  }
  if (!KITCHEN_FLOW.includes(next) || !parceloConfigured()) return;
  const settings = await getSettings();
  if (settings.deliveryProvider !== "PARCELO") return;
  const bookOn = settings.parceloBookOn as BookOn;
  if (bookOn === "MANUAL" || KITCHEN_FLOW.indexOf(next) < KITCHEN_FLOW.indexOf(bookOn)) return;
  // Automatic booking happens once per part. After a failure or a cancellation, staff decide.
  if (await db.delivery.count({ where: { vendorOrderId: partId } })) return;
  await requestBooking(partId, "AUTO").catch((err) => {
    if (!(err instanceof AppError)) throw err;
  });
}

// ───────────────────────────── Booking ─────────────────────────────

/** Creates a new delivery attempt for a part and hands the booking to the worker. */
export async function requestBooking(partId: string, by: "AUTO" | "STAFF") {
  if (!parceloConfigured()) throw new AppError("Parcelo isn't connected. Add the API keys first.", 409);
  const part = await db.vendorOrder.findUnique({
    where: { id: partId },
    include: { order: { select: { code: true } }, vendor: { select: { slug: true } }, deliveries: { select: { status: true, attempt: true } } },
  });
  if (!part) throw new AppError("Order not found.", 404);
  if (!KITCHEN_FLOW.includes(part.status)) {
    throw new AppError("A rider can be booked once the cook has accepted the order, and before it leaves the kitchen.", 409);
  }
  if (part.deliveries.some((d) => LIVE_DELIVERY.includes(d.status))) throw new AppError("This part already has a delivery.", 409);

  const attempt = Math.max(0, ...part.deliveries.map((d) => d.attempt)) + 1;
  let delivery;
  try {
    delivery = await db.delivery.create({
      data: {
        vendorOrderId: partId,
        attempt,
        externalRef: `${part.order.code}-${part.vendor.slug.slice(0, 40)}-${attempt}`,
        test: parceloTestMode(),
        status: "BOOKING",
        events: {
          create: { id: randomUUID(), source: by === "AUTO" ? "BOOKING" : "STAFF", status: "BOOKING", note: by === "AUTO" ? "Booked automatically" : "Booked by staff" },
        },
      },
    });
  } catch (err) {
    // Two status changes at once both tried to book: the other one won.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") throw new AppError("Already booking.", 409);
    throw err;
  }
  await queueDeliveryJob({ kind: "book", deliveryId: delivery.id }, runDeliveryJob);
  return delivery;
}

/** The worker's entry point. */
export async function runDeliveryJob(job: DeliveryJob) {
  if (job.kind === "book") await bookDelivery(job.deliveryId);
}

const phoneOk = (p: string) => /^\+?[0-9][0-9 ()-]{6,19}$/.test(p);
const cleanPhone = (p: string | null | undefined) => (p ?? "").replace(/[^\d+ ()-]/g, "").trim();
const fit = (s: string, min: number, max: number, fallback: string) => {
  const t = s.replace(/\s+/g, " ").trim();
  return (t.length >= min ? t : fallback).slice(0, max);
};

/**
 * Books the parcel at Parcelo. Safe to repeat: the externalRef makes Parcelo book it once.
 * Throws on a temporary failure, so the queue tries again; a refusal marks the delivery FAILED.
 */
export async function bookDelivery(deliveryId: string) {
  const d = await db.delivery.findUnique({
    where: { id: deliveryId },
    include: {
      vendorOrder: {
        include: {
          items: true,
          vendor: { include: { city: { select: { name: true } } } },
          order: { include: { parts: { select: { id: true, status: true, createdAt: true }, orderBy: { createdAt: "asc" } } } },
        },
      },
    },
  });
  if (!d || d.status !== "BOOKING") return;
  const part = d.vendorOrder;
  const { order, vendor } = part;

  if (!KITCHEN_FLOW.includes(part.status) && part.status !== "OUT_FOR_DELIVERY") {
    await setStatus(d.id, "CANCELLED", "BOOKING", `Not booked: the order is ${part.status.toLowerCase().replace(/_/g, " ")}.`, { cancelReason: "Order closed before booking" });
    return;
  }

  const settings = await getSettings();
  const parcelType: ParcelType = PARCEL_TYPES.includes(settings.parceloParcelType as ParcelType) ? (settings.parceloParcelType as ParcelType) : "SMALL";

  // Cash on delivery: Parcelo's rider collects it, in pence, so only for orders in pounds.
  let codPence = 0;
  let codNote: string | null = null;
  if (order.paymentMethod === "COD" && settings.parceloCollectCod && order.currency === "GBP") {
    const live = order.parts.filter((p) => p.status !== "REJECTED" && p.status !== "CANCELLED");
    const carriesFee = live[0]?.id === part.id; // the delivery fee is collected once, with the first part
    codPence = part.subtotal + (carriesFee ? order.deliveryFee : 0);
    if (codPence > 50_000) {
      codNote = `Cash due is over £500, above Parcelo's limit: collect ${codPence / 100} GBP separately.`;
      codPence = 0;
    }
  }

  const items = part.items.map((i) => `${i.quantity}x ${i.name}`).join(", ");
  const input: NewParcel = {
    externalRef: d.externalRef,
    pickup: {
      name: fit(vendor.kitchenName, 2, 80, "Foodli kitchen"),
      phone: cleanPhone(vendor.phone),
      address: fit(vendor.address, 5, 200, `${vendor.kitchenName}, ${vendor.city.name}`),
      postcode: normalizeUkPostcode(vendor.postcode) ?? vendor.city.name, // checked below
    },
    drop: {
      name: fit(order.recipient, 2, 80, "Customer"),
      phone: cleanPhone(order.phone),
      address: fit(order.addressLine, 5, 200, `${order.addressLine}, ${order.zoneName}`),
      postcode: fit(order.addressPostcode ?? "", 2, 80, `${order.zoneName}, ${order.cityName}`),
    },
    parcelType,
    weightGrams: Math.min(25_000, Math.max(1, settings.parceloWeightGrams)),
    note: [`Foodli order ${order.code}: ${items}`, order.addressNotes && `Drop note: ${order.addressNotes}`, "Hot food, keep upright."]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 500),
    codPence,
  };

  // Parcelo looks for riders around the kitchen's postcode; with only a city name it would search
  // around the middle of town, so don't book until the kitchen has its postcode.
  if (!normalizeUkPostcode(vendor.postcode)) {
    await setStatus(d.id, "FAILED", "BOOKING", null, {
      error: `${vendor.kitchenName} has no valid postcode, so Parcelo can't find the nearest rider. Add it to the kitchen profile and book again.`,
    });
    return;
  }

  const badPhone = !phoneOk(input.pickup.phone) ? "kitchen" : !phoneOk(input.drop.phone) ? "customer" : null;
  if (badPhone) {
    await setStatus(d.id, "FAILED", "BOOKING", null, { error: `The ${badPhone} phone number isn't valid for Parcelo. Fix it and book again.` });
    return;
  }

  let parcel: ParceloParcel;
  try {
    parcel = await parcelo.book(input);
  } catch (err) {
    if (err instanceof ParceloError && !err.retryable) {
      await setStatus(d.id, "FAILED", "BOOKING", null, { error: err.message.slice(0, 500) });
      return;
    }
    await db.delivery.update({ where: { id: d.id }, data: { error: `Retrying: ${(err as Error).message}`.slice(0, 500) } });
    throw err;
  }

  // Cancelled while Parcelo was booking it: cancel it there too.
  const now = await db.delivery.findUniqueOrThrow({ where: { id: d.id }, select: { status: true, cancelReason: true } });
  if (now.status === "CANCELLED") {
    await db.delivery.update({ where: { id: d.id }, data: { trackingCode: parcel.trackingCode, trackingUrl: parcel.trackingUrl } });
    await parcelo.cancel(parcel.trackingCode, now.cancelReason ?? "Order cancelled").catch((e) => console.error("[delivery] late cancel", e));
    return;
  }

  await applyParcel(d.id, parcel, "BOOKING", undefined, codNote ?? `Booked as ${parcel.trackingCode}`);
}

async function setStatus(
  deliveryId: string,
  status: DeliveryStatus,
  source: string,
  note: string | null,
  data: Prisma.DeliveryUpdateInput = {},
) {
  await db.delivery.update({
    where: { id: deliveryId },
    data: {
      ...data,
      status,
      ...(status === "CANCELLED" ? { cancelledAt: new Date() } : {}),
      events: { create: { id: randomUUID(), source, status, note: note ?? (data.error as string | undefined) ?? null } },
    },
  });
  await announce(deliveryId, status === "FAILED" ? `Delivery failed: ${(data.error as string | undefined) ?? note ?? ""}` : null);
}

/** Updates every open page that shows this delivery; with `alert`, also rings the admins' bell. */
async function announce(deliveryId: string, alert: string | null) {
  try {
    const d = await db.delivery.findUnique({
      where: { id: deliveryId },
      select: { vendorOrder: { select: { vendor: { select: { userId: true } }, order: { select: { customerId: true, code: true } } } } },
    });
    if (!d) return;
    const { order, vendor } = d.vendorOrder;
    live.changed([order.customerId, vendor.userId], ["deliveries", "orders"], { admins: true, ref: order.code });
    if (alert) await inbox.pushAdmins({ kind: "delivery", title: `Delivery problem: ${order.code}`, body: alert, url: `/admin/orders/${order.code}` });
  } catch (err) {
    console.error("[delivery] announce", err);
  }
}

// ───────────────────────────── Applying Parcelo's view ─────────────────────────────

const toDate = (s: string | null | undefined) => (s ? new Date(s) : null);

/**
 * Brings a delivery in line with Parcelo's parcel, then moves the order part to match.
 * Webhooks may come twice or out of order: an event id is stored once, and a status never goes back.
 * Returns false for a duplicate event.
 */
export async function applyParcel(deliveryId: string, parcel: ParceloParcel, source: string, eventId?: string, note?: string) {
  let change: { from: DeliveryStatus; to: DeliveryStatus; firstAssigned: boolean; cancelledByParcelo: boolean } | null = null;
  try {
    change = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Delivery" WHERE id = ${deliveryId} FOR UPDATE`;
      const d = await tx.delivery.findUniqueOrThrow({ where: { id: deliveryId } });
      const incoming = parcel.status as DeliveryStatus;
      const final = d.status === "DELIVERED" || d.status === "CANCELLED";
      const forward = !final && RANK[incoming] > RANK[d.status];
      const same = incoming === d.status;
      const cancelledByParcelo = forward && incoming === "CANCELLED" && !d.cancelReason;

      if (eventId) {
        // Stored even when it changes nothing: a repeat of this id fails here and is skipped.
        await tx.deliveryEvent.create({ data: { id: eventId, deliveryId, source, status: incoming, note: forward ? note : `${note ?? ""} (no change)`.trim() } });
      } else if (forward) {
        await tx.deliveryEvent.create({ data: { id: randomUUID(), deliveryId, source, status: incoming, note: note ?? null } });
      }

      if (!forward && !same) {
        await tx.delivery.update({ where: { id: deliveryId }, data: { lastSyncedAt: new Date() } });
        return null; // an older snapshot
      }

      await tx.delivery.update({
        where: { id: deliveryId },
        data: {
          status: forward ? incoming : d.status,
          test: parcel.test,
          trackingCode: parcel.trackingCode,
          trackingUrl: parcel.trackingUrl,
          deliveryOtp: parcel.deliveryOtp,
          riderName: parcel.rider?.name ?? d.riderName,
          riderPhone: parcel.rider?.phone ?? d.riderPhone,
          distanceKm: parcel.distanceKm,
          chargePence: parcel.deliveryChargePence,
          codPence: parcel.codPence,
          bookedAt: d.bookedAt ?? toDate(parcel.createdAt),
          assignedAt: toDate(parcel.assignedAt) ?? d.assignedAt,
          pickedUpAt: toDate(parcel.pickedUpAt) ?? d.pickedUpAt,
          deliveredAt: toDate(parcel.deliveredAt) ?? d.deliveredAt,
          cancelledAt: toDate(parcel.cancelledAt) ?? d.cancelledAt,
          lastSyncedAt: new Date(),
          error: cancelledByParcelo ? "Parcelo cancelled this delivery. Book again, or deliver it another way." : null,
          ...(cancelledByParcelo ? { cancelReason: "Cancelled by Parcelo" } : {}),
        },
      });
      if (!forward) return null;
      return { from: d.status, to: incoming, firstAssigned: !d.assignedAt && Boolean(parcel.assignedAt), cancelledByParcelo };
    });
  } catch (err) {
    if (eventId && err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
    throw err;
  }

  if (change) {
    await announce(deliveryId, change.cancelledByParcelo ? "Parcelo cancelled this delivery. Book again, or deliver it another way." : null);
    await afterChange(deliveryId, change.to, change.firstAssigned);
  }
  return true;
}

/** Moves the order part along with the parcel, and tells the customer about their rider. */
async function afterChange(deliveryId: string, status: DeliveryStatus, firstAssigned: boolean) {
  const d = await db.delivery.findUniqueOrThrow({
    where: { id: deliveryId },
    include: {
      vendorOrder: {
        include: {
          vendor: { select: { kitchenName: true } },
          order: { include: { customer: { select: { name: true, email: true, phoneNumber: true } } } },
          deliveries: { select: { attempt: true } },
        },
      },
    },
  });
  const part = d.vendorOrder;
  // A newer attempt replaced this one: it no longer drives the order.
  if (d.attempt < Math.max(...part.deliveries.map((x) => x.attempt))) return;

  if (firstAssigned && d.riderName) {
    const c = part.order.customer;
    await notify(
      "rider_assigned",
      { phone: part.order.phone || c.phoneNumber, email: c.email },
      {
        name: c.name.split(" ")[0],
        code: part.order.code,
        kitchen: part.vendor.kitchenName,
        rider: d.riderName,
        otp: d.deliveryOtp ?? "",
        url: d.trackingUrl ?? `${env.appUrl}/orders/${part.order.code}`,
      },
    ).catch((e) => console.error("[notify]", e));
    await inbox.push([part.order.customerId], {
      kind: "delivery",
      title: `${d.riderName} is collecting your food from ${part.vendor.kitchenName}`,
      body: d.deliveryOtp ? `Order ${part.order.code} · give the rider code ${d.deliveryOtp} at the door` : `Order ${part.order.code}`,
      url: `/orders/${part.order.code}`,
    });
  }

  const move = async (to: VendorOrderStatus, note: string) => {
    try {
      await changeStatus(part.id, to, SYSTEM, { note });
    } catch (err) {
      if (!(err instanceof AppError)) throw err; // someone moved it first: fine
    }
  };
  const ref = d.trackingCode ?? d.externalRef;
  if ((status === "PICKED_UP" || status === "IN_TRANSIT" || status === "DELIVERED") && KITCHEN_FLOW.includes(part.status)) {
    await move("OUT_FOR_DELIVERY", `Collected by Parcelo rider${d.riderName ? ` ${d.riderName}` : ""} (${ref})`);
  }
  if (status === "DELIVERED") await move("DELIVERED", `Delivered by Parcelo (${ref})`);
}

// ───────────────────────────── Webhooks, staff actions and sync ─────────────────────────────

/** Handles one webhook. Returns what happened; throws only when it should be retried by Parcelo. */
export async function handleParceloWebhook(event: { id?: string; type?: string; data?: { parcel?: ParceloParcel } }) {
  const parcel = event.data?.parcel;
  if (event.type !== "parcel.status_changed" || !parcel || !event.id) return "ignored";
  const delivery = await db.delivery.findFirst({
    where: { OR: [{ externalRef: parcel.externalRef ?? "-" }, { trackingCode: parcel.trackingCode }] },
    select: { id: true },
  });
  if (!delivery) return "unknown parcel"; // booked outside Foodli: not ours to track
  const applied = await applyParcel(delivery.id, parcel, "WEBHOOK", event.id.slice(0, 100));
  return applied ? "applied" : "duplicate";
}

const refOf = (d: { trackingCode: string | null; externalRef: string }) => d.trackingCode ?? d.externalRef;

/** Cancels a delivery that no rider has collected yet. */
export async function cancelDelivery(deliveryId: string, reason: string) {
  const d = await db.delivery.findUnique({ where: { id: deliveryId } });
  if (!d) throw new AppError("Delivery not found.", 404);
  if (!CANCELLABLE.includes(d.status)) {
    throw new AppError(d.status === "PICKED_UP" || d.status === "IN_TRANSIT" ? "The rider already has the food: it can't be cancelled now." : "This delivery is closed.", 409);
  }
  const why = reason.slice(0, 300) || "Cancelled by Foodli";
  if (d.status === "BOOKING") {
    // The booking job sees this and cancels at Parcelo if its answer was already on the way.
    await setStatus(d.id, "CANCELLED", "STAFF", why, { cancelReason: why, error: null });
    return;
  }
  await db.delivery.update({ where: { id: d.id }, data: { cancelReason: why } });
  try {
    const parcel = await parcelo.cancel(refOf(d), why);
    await applyParcel(d.id, parcel, "STAFF", undefined, why);
  } catch (err) {
    if (err instanceof ParceloError && err.status === 409) {
      await refreshDelivery(d.id).catch(() => {});
      throw new AppError("Parcelo says the rider already has it, so it can't be cancelled.", 409);
    }
    await db.delivery.update({ where: { id: d.id }, data: { cancelReason: null } });
    throw err instanceof ParceloError ? new AppError(err.message, 502) : err;
  }
}

/** Asks Parcelo for the latest state (or retries a booking that is still waiting). */
export async function refreshDelivery(deliveryId: string) {
  const d = await db.delivery.findUnique({ where: { id: deliveryId } });
  if (!d) throw new AppError("Delivery not found.", 404);
  if (d.status === "BOOKING") return bookDelivery(d.id);
  try {
    const parcel = await parcelo.get(refOf(d));
    await applyParcel(d.id, parcel, "POLL");
  } catch (err) {
    throw err instanceof ParceloError ? new AppError(err.message, err.status === 404 ? 404 : 502) : err;
  }
}

/** Sandbox only: moves a test parcel to its next step, as Parcelo's rider would. */
export async function simulateDelivery(deliveryId: string) {
  const d = await db.delivery.findUnique({ where: { id: deliveryId } });
  if (!d) throw new AppError("Delivery not found.", 404);
  if (!d.test) throw new AppError("Only test deliveries can be simulated.", 409);
  if (!MOVING.includes(d.status)) throw new AppError("Nothing to simulate for this delivery.", 409);
  try {
    const parcel = await parcelo.simulate(refOf(d));
    await applyParcel(d.id, parcel, "STAFF", undefined, "Simulated (test mode)");
  } catch (err) {
    throw err instanceof ParceloError ? new AppError(err.message, 502) : err;
  }
}

/**
 * The worker's safety net, every few minutes: retries waiting bookings and polls live parcels
 * whose webhook may have been missed.
 */
export async function syncActiveDeliveries() {
  if (!parceloConfigured()) return { booked: 0, polled: 0, failed: 0 };
  const now = Date.now();
  let booked = 0;
  let polled = 0;
  let failed = 0;

  const waiting = await db.delivery.findMany({ where: { status: "BOOKING", updatedAt: { lt: new Date(now - 2 * 60_000) } }, take: 25 });
  for (const d of waiting) {
    if (d.createdAt.getTime() < now - 60 * 60_000) {
      await setStatus(d.id, "FAILED", "POLL", null, { error: "Parcelo didn't answer for an hour. Book again when it's back." });
      failed++;
      continue;
    }
    await bookDelivery(d.id).then(() => booked++, (e) => console.error("[delivery] retry booking", d.externalRef, e.message));
  }

  const stale = await db.delivery.findMany({
    where: {
      status: { in: MOVING },
      OR: [{ lastSyncedAt: null }, { lastSyncedAt: { lt: new Date(now - 4 * 60_000) } }],
    },
    orderBy: { lastSyncedAt: { sort: "asc", nulls: "first" } },
    take: 50,
  });
  for (const d of stale) {
    try {
      await applyParcel(d.id, await parcelo.get(refOf(d)), "POLL");
      polled++;
    } catch (err) {
      console.error("[delivery] poll", d.externalRef, (err as Error).message);
      if (err instanceof ParceloError && err.status === 429) break;
    }
  }
  return { booked, polled, failed };
}

// ───────────────────────────── Reads ─────────────────────────────

export async function deliveryDashboard() {
  const [active, attention, events, counts] = await Promise.all([
    db.delivery.findMany({
      where: { status: { in: ["BOOKING", ...MOVING] } },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { vendorOrder: { select: { status: true, order: { select: { code: true, recipient: true, zoneName: true } }, vendor: { select: { kitchenName: true } } } } },
    }),
    db.delivery.findMany({
      where: {
        OR: [{ status: "FAILED" }, { status: "CANCELLED", cancelReason: "Cancelled by Parcelo" }],
        vendorOrder: { status: { in: KITCHEN_FLOW } },
      },
      orderBy: { updatedAt: "desc" },
      take: 50,
      include: { vendorOrder: { select: { id: true, status: true, deliveries: { select: { status: true } }, order: { select: { code: true } }, vendor: { select: { kitchenName: true } } } } },
    }),
    db.deliveryEvent.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { delivery: { select: { trackingCode: true, externalRef: true, vendorOrder: { select: { order: { select: { code: true } } } } } } },
    }),
    db.delivery.groupBy({ by: ["status"], _count: true, where: { createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } } }),
  ]);
  return {
    active,
    // Only parts still waiting for a rider, and not already booked again.
    attention: attention.filter((d) => !d.vendorOrder.deliveries.some((x) => LIVE_DELIVERY.includes(x.status))),
    events,
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count])) as Partial<Record<DeliveryStatus, number>>,
  };
}
