import "server-only";
import { Hono } from "hono";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { Role, VendorOrderStatus, VendorStatus } from "@/generated/prisma/enums";
import { FOOD_ICONS } from "@/components/ui/icons";
import * as actions from "@/server/actions/admin";
import { fromApi, type ActionResult } from "@/server/actions/result";
import { AppError, type CurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { parcelo, ParceloError, parceloApiUrl, parceloConfigured, parceloTestMode, PARCEL_TYPES } from "@/server/delivery/parcelo";
import { env, stripeEnabled } from "@/server/env";
import { isPlaceholderEmail, maskSecrets } from "@/server/notifications";
import { smtpConfig } from "@/server/notifications/providers";
import { DEFAULT_TEMPLATES, TEMPLATE_INFO } from "@/server/notifications/templates";
import { listPendingInvites } from "@/server/services/admin-invites";
import { dashboardStats } from "@/server/services/admin";
import { BOOK_ON_OPTIONS, deliveryDashboard, LIVE_DELIVERY } from "@/server/services/delivery";
import { allowedNext, orderDetailInclude, overallStatus } from "@/server/services/orders";
import { allVendorBalances, vendorBalance } from "@/server/services/payouts";
import { postcodePoint } from "@/server/postcodes";
import { riderLocations, ridersOnTheRoad } from "@/server/services/rider-location";
import { getSettings } from "@/server/settings";
import { privateDocumentUrl, publicUrl } from "@/server/storage";
import { isSuperAdmin, superAdminEmails } from "@/server/super-admin";

/**
 * The admin panel for the mobile app. Reading: one GET per page of /admin on the website. Changing:
 * POST /actions/<name>, which runs the very same server actions as the website's buttons and forms,
 * so the rules (and who may do what) exist once.
 */

type Env = { Variables: { user: CurrentUser | null } };
export const adminApi = new Hono<Env>();

adminApi.use("*", async (c, next) => {
  const user = c.get("user");
  if (!user) throw new AppError("Please sign in first.", 401);
  if (user.role !== "ADMIN") throw new AppError("You don't have access to this.", 403);
  c.header("cache-control", "private, no-store");
  await next();
});

const oneOf = <T extends string>(values: Record<string, T>, v: string | undefined) => (v && v in values ? (v as T) : undefined);
const contact = (email: string) => (isPlaceholderEmail(email) ? null : email);

// ── Pages ──

adminApi.get("/dashboard", async (c) => {
  const { recent, ...s } = await dashboardStats();
  return c.json({
    ...s,
    recent: recent.map((o) => ({ id: o.id, code: o.code, customer: o.customer.name, zoneName: o.zoneName, placedAt: o.placedAt, total: o.total, status: overallStatus(o.parts) })),
  });
});

adminApi.get("/orders", async (c) => {
  const status = oneOf(VendorOrderStatus, c.req.query("status"));
  const vendor = c.req.query("vendor");
  const q = (c.req.query("q") ?? "").trim();
  const part: Prisma.VendorOrderWhereInput = {
    ...(status ? { status } : {}),
    ...(vendor ? { vendorId: vendor } : {}),
    ...(c.req.query("refund") === "pending" ? { refundStatus: "PENDING" } : {}),
  };
  const orders = await db.order.findMany({
    where: {
      placedAt: { not: null },
      ...(Object.keys(part).length ? { parts: { some: part } } : {}),
      ...(q ? { OR: [{ code: { contains: q.toUpperCase() } }, { phone: { contains: q } }, { recipient: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { placedAt: "desc" },
    take: 150,
    select: {
      id: true, code: true, placedAt: true, scheduledFor: true, recipient: true, phone: true, zoneName: true, paymentMethod: true, paymentStatus: true, total: true,
      parts: { select: { id: true, status: true, refundStatus: true, vendor: { select: { kitchenName: true } } } },
    },
  });
  return c.json(orders.map((o) => ({ ...o, status: overallStatus(o.parts) })));
});

adminApi.get("/orders/:code", async (c) => {
  const code = c.req.param("code");
  const [order, riders, deliveries] = await Promise.all([
    db.order.findUnique({ where: { code }, include: orderDetailInclude }),
    db.user.findMany({ where: { role: { in: ["DELIVERY", "ADMIN"] }, banned: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.delivery.findMany({ where: { vendorOrder: { order: { code } } }, orderBy: { attempt: "desc" } }),
  ]);
  if (!order) throw new AppError("Order not found.", 404);
  const connected = parceloConfigured();
  const onTheWay = order.parts.filter((p) => p.status === "OUT_FOR_DELIVERY" && p.deliveryUserId).map((p) => p.deliveryUserId!);
  const [locations, destination] = await Promise.all([riderLocations(onTheWay), onTheWay.length ? postcodePoint(order.addressPostcode) : null]);
  return c.json({
    ...order,
    customer: { ...order.customer, email: contact(order.customer.email) },
    status: overallStatus(order.parts),
    riders,
    destination,
    parts: order.parts.map((p) => {
      const mine = deliveries.filter((d) => d.vendorOrderId === p.id);
      return {
        ...p,
        next: allowedNext(p.status, "ADMIN"),
        deliveries: mine,
        canBook: connected && ["ACCEPTED", "PREPARING", "READY"].includes(p.status) && !mine.some((d) => LIVE_DELIVERY.includes(d.status)),
        riderLocation: p.status === "OUT_FOR_DELIVERY" && p.deliveryUserId ? (locations.get(p.deliveryUserId) ?? null) : null,
      };
    }),
  });
});

adminApi.get("/vendors", async (c) => {
  const status = oneOf(VendorStatus, c.req.query("status"));
  const q = (c.req.query("q") ?? "").trim();
  const [vendors, counts] = await Promise.all([
    db.vendor.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(q ? { OR: [{ kitchenName: { contains: q, mode: "insensitive" } }, { cookName: { contains: q, mode: "insensitive" } }, { phone: { contains: q } }] } : {}),
      },
      orderBy: { createdAt: status === "PENDING" ? "asc" : "desc" },
      select: { id: true, kitchenName: true, cookName: true, phone: true, status: true, createdAt: true, city: { select: { name: true } } },
      take: 200,
    }),
    db.vendor.groupBy({ by: ["status"], _count: true }),
  ]);
  return c.json({ vendors, counts: Object.fromEntries(counts.map((r) => [r.status, r._count])) });
});

adminApi.get("/vendors/:id", async (c) => {
  const v = await db.vendor.findUnique({
    where: { id: c.req.param("id") },
    include: {
      user: { select: { email: true } },
      city: true,
      cuisines: { include: { cuisine: true } },
      zones: { include: { zone: true } },
      _count: { select: { items: { where: { archived: false } }, vendorOrders: true } },
    },
  });
  if (!v) throw new AppError("Kitchen not found.", 404);
  const balance = await vendorBalance(v.id);
  return c.json({
    id: v.id, slug: v.slug, kitchenName: v.kitchenName, cookName: v.cookName, status: v.status, statusNote: v.statusNote, createdAt: v.createdAt,
    phone: v.phone, email: v.email ?? contact(v.user.email), address: v.address, city: v.city.name,
    zones: v.zones.map((z) => z.zone.name), cuisines: v.cuisines.map((x) => x.cuisine.name),
    minNoticeMins: v.minNoticeMins, isOpen: v.isOpen, bio: v.bio, story: v.story, photos: v.photos.map((p) => publicUrl(p, 400)),
    hasDocument: Boolean(v.idDocumentKey), dishes: v._count.items, orders: v._count.vendorOrders,
    ratingAvg: v.ratingAvg, ratingCount: v.ratingCount, balance: balance.balance,
  });
});

/** A 10-minute link to the cook's ID or licence. */
adminApi.get("/vendors/:id/document", async (c) => {
  const v = await db.vendor.findUnique({ where: { id: c.req.param("id") }, select: { idDocumentKey: true } });
  if (!v?.idDocumentKey) throw new AppError("No document was uploaded.", 404);
  const url = privateDocumentUrl(v.idDocumentKey);
  if (!url) throw new AppError("This document can only be opened on the website.", 409);
  return c.json({ url });
});

adminApi.get("/payouts", async (c) => {
  const [balances, recent] = await Promise.all([
    allVendorBalances(),
    db.payout.findMany({ orderBy: { paidAt: "desc" }, take: 30, include: { vendor: { select: { kitchenName: true } }, recordedBy: { select: { name: true } } } }),
  ]);
  return c.json({ balances, recent });
});

adminApi.get("/promotions", async (c) => {
  const [slots, bookings] = await Promise.all([
    db.promotionSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.promotionBooking.findMany({
      where: { status: { not: "CANCELLED" } },
      orderBy: { startDate: "desc" },
      take: 100,
      select: { id: true, startDate: true, endDate: true, amount: true, status: true, paidAt: true, slot: { select: { name: true } }, vendor: { select: { kitchenName: true } } },
    }),
  ]);
  return c.json({ slots, bookings });
});

adminApi.get("/reviews", async (c) =>
  c.json(
    await db.review.findMany({
      where: c.req.query("show") === "hidden" ? { hidden: true } : {},
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true, rating: true, comment: true, hidden: true, createdAt: true,
        customer: { select: { name: true } }, vendor: { select: { kitchenName: true } }, vendorOrder: { select: { order: { select: { code: true } } } },
      },
    }),
  ),
);

adminApi.get("/zones", async (c) =>
  c.json(
    await db.city.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { _count: { select: { vendors: true } }, zones: { orderBy: { name: "asc" }, include: { _count: { select: { vendorZones: true, orders: true } } } } },
    }),
  ),
);

adminApi.get("/cuisines", async (c) => {
  const cuisines = await db.cuisine.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { _count: { select: { vendors: true } } } });
  return c.json({
    cuisines: cuisines.map(({ image, _count, ...x }) => ({ ...x, image: publicUrl(image, 200), vendors: _count.vendors })),
    icons: Object.entries(FOOD_ICONS).map(([value, { label }]) => ({ value, label })),
  });
});

adminApi.get("/users", async (c) => {
  const me = c.get("user")!;
  const superMe = isSuperAdmin(me);
  const role = oneOf(Role, c.req.query("role"));
  const q = (c.req.query("q") ?? "").trim();
  const users = await db.user.findMany({
    where: {
      ...(role ? { role } : {}),
      ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { email: { contains: q, mode: "insensitive" } }, { phoneNumber: { contains: q } }] } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { _count: { select: { orders: { where: { placedAt: { not: null } } } } } },
  });
  return c.json({
    superAdmin: superMe,
    users: users.map((u) => {
      const superUser = isSuperAdmin(u);
      return {
        id: u.id, name: u.name, email: contact(u.email), phoneNumber: u.phoneNumber, role: u.role, banned: u.banned, createdAt: u.createdAt, orders: u._count.orders, superAdmin: superUser,
        canManage: u.id !== me.id && !superUser && (u.role !== "ADMIN" || superMe),
      };
    }),
  });
});

adminApi.get("/admins", async (c) => {
  const me = c.get("user")!;
  const superMe = isSuperAdmin(me);
  const [admins, invites] = await Promise.all([db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } }), superMe ? listPendingInvites() : []]);
  return c.json({
    superAdmin: superMe,
    admins: admins.map((u) => ({ id: u.id, name: u.name, email: u.email, createdAt: u.createdAt, banned: u.banned, superAdmin: isSuperAdmin(u), me: u.id === me.id })),
    invites: invites.map((i) => ({ id: i.id, email: i.email, createdAt: i.createdAt, expiresAt: i.expiresAt, invitedBy: i.invitedBy?.name ?? null })),
  });
});

adminApi.get("/messages", async (c) => {
  const [items, failed] = await Promise.all([db.notification.findMany({ orderBy: { createdAt: "desc" }, take: 150 }), db.notification.count({ where: { status: "FAILED" } })]);
  return c.json({
    failed,
    items: items.map((n) => ({
      id: n.id, channel: n.channel, to: n.to, status: n.status, createdAt: n.createdAt, error: n.error?.slice(0, 200) ?? null,
      subject: n.subject ? maskSecrets(n.subject) : null, body: maskSecrets(n.body).slice(0, 220),
    })),
  });
});

adminApi.get("/delivery", async (c) => {
  const configured = parceloConfigured();
  const [s, dash, riders, connection] = await Promise.all([
    getSettings(),
    deliveryDashboard(),
    ridersOnTheRoad(),
    configured
      ? parcelo.me().then((me) => ({ name: me.name, test: me.mode === "test" || parceloTestMode(), error: null }), (err: unknown) => ({ name: null, test: false, error: err instanceof ParceloError ? err.message : "Couldn't reach Parcelo." }))
      : null,
  ]);
  return c.json({
    ...dash,
    riders,
    configured,
    connection,
    apiUrl: parceloApiUrl(),
    webhookUrl: `${env.appUrl}/api/v1/webhooks/parcelo`,
    webhookSecret: Boolean(process.env.PARCELO_WEBHOOK_SECRET),
    bookOn: BOOK_ON_OPTIONS,
    parcelTypes: PARCEL_TYPES,
    settings: { deliveryProvider: s.deliveryProvider, parceloBookOn: s.parceloBookOn, parceloParcelType: s.parceloParcelType, parceloWeightGrams: s.parceloWeightGrams, parceloCollectCod: s.parceloCollectCod, currency: s.currency },
  });
});

adminApi.get("/settings", async (c) => {
  const me = c.get("user")!;
  const superMe = isSuperAdmin(me);
  const [s, smtp] = await Promise.all([getSettings(), smtpConfig()]);
  const from = /^(.*?)\s*<([^>]+)>$/.exec(s.emailFrom ?? "");
  return c.json({
    superAdmin: superMe,
    commissionRate: s.commissionRate, platformCharge: s.platformCharge, currency: s.currency, contactEmail: s.contactEmail, contactPhone: s.contactPhone,
    services: [
      { label: "Stripe card payments", on: stripeEnabled() },
      { label: "SMS gateway", on: Boolean(process.env.SMS_API_URL) },
      { label: "Email", on: Boolean(smtp || process.env.RESEND_API_KEY) },
      { label: "Parcelo riders", on: parceloConfigured() },
    ],
    email: {
      sending: smtp ? { from: smtp.from, host: smtp.host, port: smtp.port, source: smtp.source } : null,
      saved: Boolean(s.smtpPassEnc),
      testTo: contact(me.email) ?? "",
      form: superMe
        ? { host: s.smtpHost ?? smtp?.host ?? "smtp.gmail.com", port: s.smtpPort ?? smtp?.port ?? 465, user: s.smtpUser ?? smtp?.user ?? superAdminEmails()[0] ?? "", fromName: from?.[1] ?? "Foodli", fromEmail: from && from[2] !== s.smtpUser ? from[2] : "" }
        : null,
    },
    templates: Object.entries(TEMPLATE_INFO).map(([key, info]) => ({
      key, label: info.label, vars: info.vars,
      default: DEFAULT_TEMPLATES[key as keyof typeof DEFAULT_TEMPLATES],
      current: ((s.notificationTemplates ?? {}) as Record<string, object>)[key] ?? {},
    })),
  });
});

// ── Changes ──

type Form = (prev: unknown, form: FormData) => Promise<ActionResult<unknown>>;
type Call = (...args: never[]) => Promise<ActionResult<unknown>>;

/** Website forms: { form: { field: "value" } }, with the same field names. */
const FORMS: Record<string, Form> = {
  deliveryNotes: actions.deliveryNotesAdminAction,
  saveCity: actions.saveCityAction,
  saveZone: actions.saveZoneAction,
  saveCuisine: actions.saveCuisineAction,
  saveSettings: actions.saveSettingsAction,
  saveTemplates: actions.saveTemplatesAction,
  saveEmail: actions.saveEmailSettingsAction,
  testEmail: actions.testEmailAction,
  payout: actions.payoutAction,
  saveSlot: actions.saveSlotAction,
  inviteAdmin: actions.inviteAdminAction,
  saveDelivery: actions.saveDeliverySettingsAction,
};

/** Website buttons: { args: [...] }, checked here because a button's arguments are fixed on the website. */
const id = z.string().min(1).max(64);
const note = z.string().max(1000).optional();
const call = <T extends z.ZodTuple>(args: T, fn: (...a: z.infer<T>) => Promise<ActionResult<unknown>>) => ({ args, fn: fn as Call });
const CALLS: Record<string, { args: z.ZodTuple; fn: Call }> = {
  vendorStatus: call(z.tuple([id, z.enum(VendorStatus), note]), actions.vendorStatusAdminAction),
  orderStatus: call(z.tuple([id, z.enum(VendorOrderStatus), note]), actions.adminOrderStatusAction),
  refund: call(z.tuple([id]), actions.refundAction),
  manualRefund: call(z.tuple([id, note]), actions.manualRefundAction),
  moveCity: call(z.tuple([id, z.enum(["up", "down"])]), actions.moveCityAction),
  deleteCity: call(z.tuple([id]), actions.deleteCityAction),
  deleteZone: call(z.tuple([id]), actions.deleteZoneAction),
  deleteCuisine: call(z.tuple([id]), actions.deleteCuisineAction),
  disableBooking: call(z.tuple([id, z.boolean()]), actions.setBookingDisabledAction),
  hideReview: call(z.tuple([id, z.boolean()]), actions.hideReviewAction),
  setRole: call(z.tuple([id, z.enum(Role)]), actions.setUserRoleAction),
  setBanned: call(z.tuple([id, z.boolean()]), actions.setUserBannedAction),
  clearEmail: call(z.tuple([]), actions.clearEmailSettingsAction),
  resendInvite: call(z.tuple([id]), actions.resendAdminInviteAction),
  revokeInvite: call(z.tuple([id]), actions.revokeAdminInviteAction),
  bookDelivery: call(z.tuple([id]), actions.bookDeliveryAction),
  cancelDelivery: call(z.tuple([id, note]), actions.cancelDeliveryAction),
  refreshDelivery: call(z.tuple([id]), actions.refreshDeliveryAction),
  simulateDelivery: call(z.tuple([id]), actions.simulateDeliveryAction),
  syncDeliveries: call(z.tuple([]), actions.syncDeliveriesAction),
};

const bodySchema = z.object({ form: z.record(z.string(), z.string().max(5000)).optional(), args: z.array(z.unknown()).max(5).optional() });

async function finish(work: () => Promise<ActionResult<unknown>>) {
  const r = await fromApi.run(true, work);
  if (!r.ok) throw new AppError(r.error, 400);
  return { ok: true, message: r.message ?? null, data: r.data ?? null };
}

adminApi.post("/actions/:name", async (c) => {
  const name = c.req.param("name");
  const body = bodySchema.parse(await c.req.json());
  if (Object.hasOwn(FORMS, name)) {
    const form = new FormData();
    for (const [k, v] of Object.entries(body.form ?? {})) form.set(k, v);
    return c.json(await finish(() => FORMS[name](null, form)));
  }
  if (Object.hasOwn(CALLS, name)) {
    const { args, fn } = CALLS[name];
    const input = args.parse(body.args ?? []);
    return c.json(await finish(() => fn(...(input as never[]))));
  }
  throw new AppError("Unknown action.", 404);
});

/** Cuisine photo: multipart "photo", or "remove" = "true". */
adminApi.post("/cuisines/:id/photo", async (c) => {
  const form = await c.req.formData();
  return c.json(await finish(() => actions.cuisinePhotoAction(c.req.param("id"), form)));
});
