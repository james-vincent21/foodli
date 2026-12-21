import "server-only";
import { z } from "zod";
import { formatDate, localDay } from "@/lib/time";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { env, stripeEnabled } from "@/server/env";
import { notify } from "@/server/notifications";
import { getSettings } from "@/server/settings";
import { getStripe } from "@/server/stripe";

/**
 * Paid promotion slots. A slot (e.g. "Homepage featured #1") holds one vendor at a time. A booking
 * covers one period (slot.durationDays) from the chosen start date and is paid by Stripe. A pending
 * booking holds its dates for 30 minutes while the vendor pays.
 */

const HOLD_MINUTES = 30;

export const slotSchema = z.object({
  name: z.string().trim().min(2).max(60),
  description: z.string().trim().max(200).default(""),
  durationDays: z.number().int().min(1).max(365),
  price: z.number().int().positive(),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

const DAY = 86400_000;

export function bookingRange(start: Date, durationDays: number) {
  const startDate = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  return { startDate, endDate: new Date(startDate.getTime() + (durationDays - 1) * DAY) };
}

/** Bookings that block the slot: paid ones, and unpaid ones still inside their hold. */
function blockingWhere(slotId: string, startDate: Date, endDate: Date) {
  return {
    slotId,
    startDate: { lte: endDate },
    endDate: { gte: startDate },
    OR: [{ status: "ACTIVE" as const }, { status: "PENDING_PAYMENT" as const, holdExpiresAt: { gt: new Date() } }],
  };
}

/** Booked date ranges per slot from today, so the vendor can see what is free. */
export async function slotsWithAvailability() {
  const today = localDay(new Date());
  return db.promotionSlot.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      bookings: {
        where: {
          endDate: { gte: today },
          OR: [{ status: "ACTIVE" }, { status: "PENDING_PAYMENT", holdExpiresAt: { gt: new Date() } }],
        },
        orderBy: { startDate: "asc" },
        select: { id: true, startDate: true, endDate: true, status: true, vendorId: true },
      },
    },
  });
}

export async function bookSlot(vendorId: string, slotId: string, start: Date) {
  if (!stripeEnabled()) throw new AppError("Online payment is not set up yet. Please contact the Foodli team.");
  const vendor = await db.vendor.findUnique({ where: { id: vendorId } });
  if (!vendor || vendor.status !== "APPROVED") throw new AppError("Only approved kitchens can book promotions.");

  const today = localDay(new Date());
  if (Number.isNaN(start.getTime()) || start < today) throw new AppError("Choose a start date from today onwards.");
  if (start.getTime() > today.getTime() + 180 * DAY) throw new AppError("You can book up to 6 months ahead.");

  const booking = await db.$transaction(async (tx) => {
    // Lock the slot row: two vendors booking the same dates at once are serialised here.
    const locked = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM "PromotionSlot" WHERE id = ${slotId} AND active = true FOR UPDATE`;
    if (locked.length === 0) throw new AppError("That slot is not available.");
    const slot = await tx.promotionSlot.findUniqueOrThrow({ where: { id: slotId } });
    const { startDate, endDate } = bookingRange(start, slot.durationDays);

    const clash = await tx.promotionBooking.findFirst({ where: blockingWhere(slotId, startDate, endDate) });
    if (clash) {
      throw new AppError(
        `${slot.name} is already booked from ${formatDate(clash.startDate)} to ${formatDate(clash.endDate)}. Choose other dates.`,
      );
    }
    return tx.promotionBooking.create({
      data: {
        slotId,
        vendorId,
        startDate,
        endDate,
        amount: slot.price,
        holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
      },
      include: { slot: true },
    });
  });

  const settings = await getSettings();
  const session = await getStripe().checkout.sessions.create({
    mode: "payment",
    client_reference_id: booking.id,
    metadata: { kind: "promotion", bookingId: booking.id },
    expires_at: Math.floor(Date.now() / 1000) + HOLD_MINUTES * 60,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: settings.currency.toLowerCase(),
          unit_amount: booking.amount,
          product_data: {
            name: `${booking.slot.name}: ${formatDate(booking.startDate)} – ${formatDate(booking.endDate)}`,
          },
        },
      },
    ],
    success_url: `${env.appUrl}/vendor/promotions?paid=1`,
    cancel_url: `${env.appUrl}/vendor/promotions?cancelled=1`,
  });
  await db.promotionBooking.update({ where: { id: booking.id }, data: { stripeSessionId: session.id } });
  return session.url!;
}

/** Webhook: payment succeeded. Idempotent. */
export async function activateBooking(bookingId: string) {
  const booking = await db.promotionBooking.findUnique({
    where: { id: bookingId },
    include: { slot: true, vendor: { include: { user: { select: { email: true } } } } },
  });
  if (!booking || booking.status === "ACTIVE") return;
  // Paid after the hold lapsed and someone else took the dates: keep it, admin resolves it.
  const clash = await db.promotionBooking.findFirst({
    where: { ...blockingWhere(booking.slotId, booking.startDate, booking.endDate), id: { not: booking.id }, status: "ACTIVE" },
  });
  await db.promotionBooking.update({
    where: { id: bookingId },
    data: { status: clash ? "DISABLED" : "ACTIVE", paidAt: new Date(), holdExpiresAt: null },
  });
  if (clash) {
    console.warn(`[promotion] booking ${bookingId} was paid after its dates were taken; disabled for admin review`);
    return;
  }
  await notify(
    "promotion_active",
    { phone: booking.vendor.phone, email: booking.vendor.email ?? booking.vendor.user.email },
    {
      kitchen: booking.vendor.kitchenName,
      slot: booking.slot.name,
      start: formatDate(booking.startDate),
      end: formatDate(booking.endDate),
    },
  ).catch((e) => console.error("[notify]", e));
}

export async function cancelPendingBooking(bookingId: string) {
  await db.promotionBooking.updateMany({
    where: { id: bookingId, status: "PENDING_PAYMENT" },
    data: { status: "CANCELLED", holdExpiresAt: null },
  });
}
