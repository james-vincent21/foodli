"use server";

import { z } from "zod";
import type { Role, VendorOrderStatus, VendorStatus } from "@/generated/prisma/enums";
import { AppError, actionUser } from "@/server/auth";
import { db } from "@/server/db";
import { TEMPLATE_INFO, type TemplateKey } from "@/server/notifications/templates";
import { parceloConfigured, PARCEL_TYPES, type ParcelType } from "@/server/delivery/parcelo";
import { BOOK_ON_OPTIONS, cancelDelivery, refreshDelivery, requestBooking, simulateDelivery, syncActiveDeliveries } from "@/server/services/delivery";
import { changeStatus } from "@/server/services/orders";
import { markRefundedManually, refundPart } from "@/server/services/payments";
import { recordPayout } from "@/server/services/payouts";
import { slotSchema } from "@/server/services/promotions";
import { setReviewHidden } from "@/server/services/reviews";
import { setVendorStatus, slugify } from "@/server/services/vendors";
import { isSuperAdmin } from "@/server/super-admin";
import { inviteAdmin, resendAdminInvite, revokeAdminInvite } from "@/server/services/admin-invites";
import { emailConfigured, emailHtml, smtpConfig, smtpTransport } from "@/server/notifications/providers";
import { seal } from "@/server/secret-box";
import { FOOD_ICONS } from "@/components/ui/icons";
import { bool, file, money, num, run, str, type ActionResult } from "./result";
import { saveUpload } from "@/server/storage";

const admin = () => actionUser(["ADMIN"]);

// ── Vendors ──
export async function vendorStatusAdminAction(vendorId: string, status: VendorStatus, note?: string) {
  return run(async () => {
    await admin();
    await setVendorStatus(vendorId, status, note);
  }, "Updated.");
}

// ── Orders ──
export async function adminOrderStatusAction(partId: string, status: VendorOrderStatus, note?: string) {
  return run(async () => {
    const user = await admin();
    await changeStatus(partId, status, { id: user.id, role: "ADMIN" }, { note, reason: status === "REJECTED" ? note : undefined });
  }, "Status updated.");
}

export async function deliveryNotesAdminAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const deliveryUserId = str(form, "deliveryUserId") || null;
    if (deliveryUserId) {
      const rider = await db.user.findUnique({ where: { id: deliveryUserId } });
      if (!rider || (rider.role !== "DELIVERY" && rider.role !== "ADMIN")) throw new AppError("Choose a delivery team member.");
    }
    await db.vendorOrder.update({
      where: { id: str(form, "partId") },
      data: { deliveryNotes: str(form, "deliveryNotes").slice(0, 1000) || null, deliveryUserId },
    });
  }, "Saved.");
}

export async function refundAction(partId: string) {
  return run(async () => {
    const user = await admin();
    await refundPart(partId, user.id);
  }, "Refund sent to Stripe.");
}

export async function manualRefundAction(partId: string, note?: string) {
  return run(async () => {
    const user = await admin();
    await markRefundedManually(partId, user.id, note || "refunded outside Stripe");
  }, "Refund recorded.");
}

// ── Cities & zones ──
export async function saveCityAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const name = z.string().trim().min(2, "Enter a city name.").max(40).parse(str(form, "name"));
    const id = str(form, "id");
    try {
      if (id) await db.city.update({ where: { id }, data: { name, slug: slugify(name), active: bool(form, "active") } });
      else await db.city.create({ data: { name, slug: slugify(name), active: true, sortOrder: await db.city.count() } });
    } catch {
      throw new AppError("A city with that name already exists.");
    }
  }, "City saved.");
}

/** Moves a city up or down in the lists customers and cooks pick from. */
export async function moveCityAction(cityId: string, direction: "up" | "down") {
  return run(async () => {
    await admin();
    const cities = await db.city.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true } });
    const i = cities.findIndex((c) => c.id === cityId);
    const j = direction === "up" ? i - 1 : i + 1;
    if (i < 0 || j < 0 || j >= cities.length) return;
    [cities[i], cities[j]] = [cities[j], cities[i]];
    await db.$transaction(cities.map((c, sortOrder) => db.city.update({ where: { id: c.id }, data: { sortOrder } })));
  });
}

/** Deletes a city nobody uses yet. One with kitchens or orders can only be hidden. */
export async function deleteCityAction(cityId: string) {
  return run(async () => {
    await admin();
    const [vendors, orders, addresses] = await Promise.all([
      db.vendor.count({ where: { cityId } }),
      db.order.count({ where: { zone: { cityId } } }),
      db.address.count({ where: { zone: { cityId } } }),
    ]);
    if (vendors || orders || addresses) {
      throw new AppError(`In use (${[vendors && `${vendors} kitchens`, orders && `${orders} orders`, addresses && `${addresses} saved addresses`].filter(Boolean).join(", ")}). Untick "Active" to hide it instead.`);
    }
    await db.city.delete({ where: { id: cityId } }); // its zones go with it
  }, "City deleted.");
}

/** Deletes a zone nobody has ordered to or saved an address in. Otherwise it can only be hidden. */
export async function deleteZoneAction(zoneId: string) {
  return run(async () => {
    await admin();
    const [orders, addresses] = await Promise.all([db.order.count({ where: { zoneId } }), db.address.count({ where: { zoneId } })]);
    if (orders || addresses) {
      throw new AppError(`In use (${[orders && `${orders} orders`, addresses && `${addresses} saved addresses`].filter(Boolean).join(", ")}). Untick "Active" to hide it instead.`);
    }
    await db.zone.delete({ where: { id: zoneId } }); // kitchens simply stop serving it
  }, "Zone deleted.");
}

export async function saveZoneAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const input = z
      .object({
        name: z.string().trim().min(2, "Enter a zone name.").max(40),
        deliveryFee: z.number({ error: "Enter a delivery fee." }).int().min(0),
        cityId: z.string().min(1),
      })
      .parse({ name: str(form, "name"), deliveryFee: money(form, "deliveryFee"), cityId: str(form, "cityId") });
    const id = str(form, "id");
    try {
      if (id) await db.zone.update({ where: { id }, data: { name: input.name, deliveryFee: input.deliveryFee, active: bool(form, "active") } });
      else await db.zone.create({ data: input });
    } catch {
      throw new AppError("That city already has a zone with this name.");
    }
  }, "Zone saved.");
}

// ── Cuisines ──
export async function saveCuisineAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const name = z.string().trim().min(2, "Enter a name.").max(40).parse(str(form, "name"));
    const icon = str(form, "icon") in FOOD_ICONS ? str(form, "icon") : "utensils";
    const id = str(form, "id");
    try {
      if (id) await db.cuisine.update({ where: { id }, data: { name, icon } });
      else await db.cuisine.create({ data: { name, icon, slug: slugify(name), sortOrder: await db.cuisine.count() } });
    } catch {
      throw new AppError("That cuisine already exists.");
    }
  }, "Cuisine saved.");
}

/** One-click cuisine photo for the homepage plates: upload ("photo") or remove ("remove"). */
export async function cuisinePhotoAction(id: string, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const photo = file(form, "photo");
    if (photo) await db.cuisine.update({ where: { id }, data: { image: await saveUpload(photo, { folder: "cuisines" }) } });
    else if (bool(form, "remove")) await db.cuisine.update({ where: { id }, data: { image: null } });
    else throw new AppError("Choose a photo.");
  }, "Photo updated.");
}

export async function deleteCuisineAction(id: string) {
  return run(async () => {
    await admin();
    await db.cuisine.delete({ where: { id } });
  });
}

// ── Settings ──
export async function saveSettingsAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const input = z
      .object({
        commissionRate: z.number({ error: "Enter a commission rate." }).min(0).max(100),
        platformCharge: z.number({ error: "Enter a platform charge (0 for none)." }).int().min(0),
        currency: z.string().trim().length(3, "Use a 3-letter currency code, e.g. GBP.").toUpperCase(),
        contactEmail: z.email("Enter a valid email."),
        contactPhone: z.string().trim().min(5).max(30),
      })
      .parse({
        commissionRate: num(form, "commissionRate"),
        platformCharge: money(form, "platformCharge"),
        currency: str(form, "currency"),
        contactEmail: str(form, "contactEmail"),
        contactPhone: str(form, "contactPhone"),
      });
    await db.settings.upsert({ where: { id: "global" }, create: { id: "global", ...input }, update: input });
  }, "Settings saved. New orders use the new rates.");
}

export async function saveTemplatesAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const templates: Record<string, Record<string, string>> = {};
    for (const key of Object.keys(TEMPLATE_INFO) as TemplateKey[]) {
      const t: Record<string, string> = {};
      for (const part of ["sms", "subject", "email"]) {
        const v = str(form, `${key}.${part}`);
        if (v) t[part] = v.slice(0, 2000);
      }
      if (Object.keys(t).length) templates[key] = t;
    }
    await db.settings.upsert({
      where: { id: "global" },
      create: { id: "global", notificationTemplates: templates },
      update: { notificationTemplates: templates },
    });
  }, "Templates saved.");
}

// ── Payouts ──
export async function payoutAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await admin();
    await recordPayout(user.id, {
      vendorId: str(form, "vendorId"),
      amount: money(form, "amount"),
      method: str(form, "method"),
      reference: str(form, "reference") || undefined,
      note: str(form, "note") || undefined,
    });
  }, "Payout recorded.");
}

// ── Promotions ──
export async function saveSlotAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const input = slotSchema.parse({
      name: str(form, "name"),
      description: str(form, "description"),
      durationDays: num(form, "durationDays"),
      price: money(form, "price"),
      active: bool(form, "active"),
      sortOrder: num(form, "sortOrder") ?? 0,
    });
    const id = str(form, "id");
    if (id) await db.promotionSlot.update({ where: { id }, data: input });
    else await db.promotionSlot.create({ data: input });
  }, "Slot saved.");
}

export async function setBookingDisabledAction(bookingId: string, disabled: boolean) {
  return run(async () => {
    await admin();
    const b = await db.promotionBooking.findUniqueOrThrow({ where: { id: bookingId } });
    if (!disabled && !b.paidAt) throw new AppError("Only paid bookings can be re-enabled.");
    await db.promotionBooking.update({ where: { id: bookingId }, data: { status: disabled ? "DISABLED" : "ACTIVE" } });
  });
}

// ── Reviews ──
export async function hideReviewAction(reviewId: string, hidden: boolean) {
  return run(async () => {
    await admin();
    await setReviewHidden(reviewId, hidden);
  });
}

// ── Users ──
export async function setUserRoleAction(userId: string, role: Role) {
  return run(async () => {
    const me = await admin();
    if (userId === me.id) throw new AppError("You can't change your own role.");
    const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (isSuperAdmin(target)) throw new AppError("A super admin's role can't be changed.");
    if ((role === "ADMIN" || target.role === "ADMIN") && !isSuperAdmin(me)) {
      throw new AppError("Only a super admin can add or remove admins.", 403);
    }
    const vendor = await db.vendor.findUnique({ where: { userId } });
    if (role === "VENDOR" && vendor?.status !== "APPROVED") throw new AppError("Approve their kitchen instead.");
    await db.user.update({ where: { id: userId }, data: { role } });
  }, "Role updated.");
}

export async function setUserBannedAction(userId: string, banned: boolean) {
  return run(async () => {
    const me = await admin();
    if (userId === me.id) throw new AppError("You can't block yourself.");
    const target = await db.user.findUniqueOrThrow({ where: { id: userId } });
    if (isSuperAdmin(target)) throw new AppError("A super admin can't be blocked.");
    if (target.role === "ADMIN" && !isSuperAdmin(me)) throw new AppError("Only a super admin can block an admin.", 403);
    await db.user.update({ where: { id: userId }, data: { banned } });
    if (banned) await db.session.deleteMany({ where: { userId } });
  }, banned ? "Account blocked." : "Account unblocked.");
}

// ── Email sending (SMTP), super admin only ──
function smtpError(err: unknown, host: string, port: number) {
  const e = err as { code?: string; responseCode?: number; message?: string };
  if (e.code === "EAUTH" || e.responseCode === 535 || e.responseCode === 534) {
    return "The mail server refused the username or password. For Gmail, use a 16-letter App password (Google account → Security → App passwords), not your normal password.";
  }
  if (e.code === "ETIMEDOUT" || e.code === "ECONNECTION" || e.code === "ESOCKET" || e.code === "ECONNREFUSED" || e.code === "EDNS") {
    return `Couldn't connect to ${host}:${port}. Check the host, and use port 465 (SSL) or 587 (STARTTLS).`;
  }
  return `The mail server said: ${(e.message ?? String(err)).slice(0, 200)}`;
}

async function superAdmin() {
  const me = await admin();
  if (!isSuperAdmin(me)) throw new AppError("Only a super admin can change email sending.", 403);
  return me;
}

export async function saveEmailSettingsAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await superAdmin();
    const input = z
      .object({
        host: z.string().trim().min(3, "Enter the SMTP server, e.g. smtp.gmail.com.").max(200).regex(/^[a-z0-9.-]+$/i, "Enter only the server name, e.g. smtp.gmail.com."),
        port: z.number({ error: "Enter the port (465 or 587)." }).int().min(1).max(65535),
        user: z.string().trim().min(3, "Enter the username (usually the full email address).").max(200),
        pass: z.string().max(200),
        fromName: z.string().trim().max(60).regex(/^[^<>"\r\n]*$/, "Don't use < > or quotes in the sender name."),
        fromEmail: z.union([z.literal(""), z.email("Enter a valid sender email.")]),
      })
      .parse({
        host: str(form, "host"),
        port: num(form, "port"),
        user: str(form, "user"),
        pass: String(form.get("pass") ?? "").replace(/\s+/g, ""),
        fromName: str(form, "fromName"),
        fromEmail: str(form, "fromEmail").toLowerCase(),
      });
    const saved = await db.settings.findUnique({ where: { id: "global" }, select: { smtpPassEnc: true, smtpUser: true } });
    const current = input.pass ? null : await smtpConfig();
    const pass = input.pass || (current?.source === "admin" && saved?.smtpUser === input.user ? current.pass : "");
    if (!pass) throw new AppError("Enter the password (for Gmail, the App password).");

    const transport = smtpTransport({ host: input.host, port: input.port, user: input.user, pass });
    try {
      await transport.verify();
    } catch (err) {
      throw new AppError(smtpError(err, input.host, input.port));
    } finally {
      transport.close();
    }
    const data = {
      smtpHost: input.host.toLowerCase(),
      smtpPort: input.port,
      smtpUser: input.user,
      smtpPassEnc: seal(pass),
      emailFrom: `${input.fromName || "Foodli"} <${input.fromEmail || input.user}>`,
    };
    await db.settings.upsert({ where: { id: "global" }, create: { id: "global", ...data }, update: data });
  }, "Connected and saved. Emails now go out from this account.");
}

export async function testEmailAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const me = await superAdmin();
    const to = z.email("Enter the address to send the test to.").parse(str(form, "to").toLowerCase());
    const c = await smtpConfig();
    if (!c) throw new AppError("Save the email settings first.");
    const transport = smtpTransport(c);
    const text = `Hi,\n\nThis is a test email from Foodli, sent by ${me.name} from Admin → Settings.\nIf you can read this, email sending works.`;
    try {
      await transport.sendMail({ from: c.from, to, subject: "Foodli test email", text, html: emailHtml(text) });
    } catch (err) {
      throw new AppError(smtpError(err, c.host, c.port));
    } finally {
      transport.close();
    }
  }, "Test email sent. Check the inbox (and the spam folder).");
}

export async function clearEmailSettingsAction() {
  return run(async () => {
    await superAdmin();
    const data = { smtpHost: null, smtpPort: null, smtpUser: null, smtpPassEnc: null, emailFrom: null };
    await db.settings.upsert({ where: { id: "global" }, create: { id: "global", ...data }, update: data });
  }, "Email settings removed.");
}

// ── Admin invitations (super admin only) ──
export type InviteResult = ActionResult<{ url: string; email: string; emailed: boolean }>;

export async function inviteAdminAction(_: unknown, form: FormData): Promise<InviteResult> {
  return run(async () => {
    const me = await admin();
    const r = await inviteAdmin(me, str(form, "email"));
    return { ...r, emailed: await emailConfigured() };
  }, "Invite sent.");
}

export async function resendAdminInviteAction(inviteId: string): Promise<InviteResult> {
  return run(async () => {
    const me = await admin();
    const r = await resendAdminInvite(me, inviteId);
    return { ...r, emailed: await emailConfigured() };
  }, "New link sent. The old link no longer works.");
}

export async function revokeAdminInviteAction(inviteId: string) {
  return run(async () => {
    const me = await admin();
    await revokeAdminInvite(me, inviteId);
  }, "Invite cancelled.");
}

// ── Delivery partner (Parcelo) ──
const deliverySettingsSchema = z.object({
  deliveryProvider: z.enum(["OWN", "PARCELO"]),
  parceloBookOn: z.enum(BOOK_ON_OPTIONS),
  parceloParcelType: z.enum(PARCEL_TYPES as [ParcelType, ...ParcelType[]]),
  parceloWeightGrams: z.number().int("Weight must be whole grams.").min(1).max(25_000, "Parcelo takes up to 25 kg."),
  parceloCollectCod: z.boolean(),
});

export async function saveDeliverySettingsAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    await admin();
    const data = deliverySettingsSchema.parse({
      deliveryProvider: str(form, "deliveryProvider"),
      parceloBookOn: str(form, "parceloBookOn"),
      parceloParcelType: str(form, "parceloParcelType"),
      parceloWeightGrams: num(form, "parceloWeightGrams"),
      parceloCollectCod: bool(form, "parceloCollectCod"),
    });
    if (data.deliveryProvider === "PARCELO" && !parceloConfigured()) {
      throw new AppError("Add PARCELO_CLIENT_ID and PARCELO_CLIENT_SECRET to the server first.");
    }
    await db.settings.upsert({ where: { id: "global" }, create: { id: "global", ...data }, update: data });
  }, "Delivery settings saved.");
}

export async function bookDeliveryAction(partId: string) {
  return run(async () => {
    await admin();
    await requestBooking(partId, "STAFF");
  }, "Booking a Parcelo rider…");
}

export async function cancelDeliveryAction(deliveryId: string, reason?: string) {
  return run(async () => {
    const user = await admin();
    await cancelDelivery(deliveryId, reason?.trim() || `Cancelled by ${user.name}`);
  }, "Delivery cancelled.");
}

export async function refreshDeliveryAction(deliveryId: string) {
  return run(async () => {
    await admin();
    await refreshDelivery(deliveryId);
  }, "Updated from Parcelo.");
}

export async function simulateDeliveryAction(deliveryId: string) {
  return run(async () => {
    await admin();
    await simulateDelivery(deliveryId);
  }, "Moved to the next step.");
}

export async function syncDeliveriesAction() {
  return run(async () => {
    await admin();
    await syncActiveDeliveries();
  }, "Synced with Parcelo.");
}
