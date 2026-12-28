import "server-only";
import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { z, ZodError } from "zod";
import type { Role, VendorOrderStatus } from "@/generated/prisma/enums";
import { auth } from "@/lib/auth/server";
import { isAppleConfigured, isGoogleConfigured } from "@/lib/auth/providers";
import { AppError, loadUser, type CurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { env, stripeEnabled } from "@/server/env";
import { publicUrl, saveUpload, UploadError } from "@/server/storage";
import { APIError } from "better-auth/api";
import { APP_RETURN_URL, challengeSchema, createAppCode, exchangeAppCode } from "@/server/services/app-auth";
import { deleteAddress, listAddresses, saveAddress } from "@/server/services/addresses";
import { forgetIfDone, riderLocations, saveRiderLocation } from "@/server/services/rider-location";
import { postcodePoint } from "@/server/postcodes";
import { emailConfigured } from "@/server/notifications/providers";
import { adminApi } from "./admin";
import { getFeaturedVendors, getVendorPage, listCities, listCuisines, searchVendors } from "@/server/services/catalog";
import { placeOrder, quoteCart } from "@/server/services/checkout";
import { allowedNext, changeStatus, getCustomerOrder, listCustomerOrders, overallStatus } from "@/server/services/orders";
import { vendorBalance } from "@/server/services/payouts";
import { bookSlot, slotsWithAvailability } from "@/server/services/promotions";
import { createReview, latestReviews, listVendorReviews, ratingBreakdown } from "@/server/services/reviews";
import { handleStripeWebhook } from "@/server/services/stripe-webhook";
import { handleParceloWebhook } from "@/server/services/delivery";
import { DEFAULT_CURRENCY } from "@/lib/money";
import { parcelo, ParceloError, verifyParceloSignature } from "@/server/delivery/parcelo";
import { vendorDeliverySelect } from "@/server/delivery/selects";
import { inbox, live } from "@/server/realtime";
import {
  applyAsVendor,
  archiveMenuItem,
  createCategory,
  createMenuItem,
  deleteCategory,
  setAvailability,
  setItemAvailable,
  setItemImage,
  updateMenuItem,
  updateVendorProfile,
} from "@/server/services/vendors";

/**
 * REST API for the mobile app (and anything else). The web pages call the same services directly
 * through server actions, so business rules live in one place: src/server/services.
 *
 * Auth: Better Auth session cookie, or "Authorization: Bearer <token>" (the token comes back in the
 * "set-auth-token" header on sign-in).
 */

type Env = { Variables: { user: CurrentUser | null } };

const app = new Hono<Env>().basePath("/api/v1");

app.use("*", cors({ origin: (o) => o ?? "*", credentials: true, exposeHeaders: ["set-auth-token"] }));

app.use("*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  c.set("user", session ? await loadUser(session.user.id) : null);
  await next();
});

app.onError((err, c) => {
  if (err instanceof ZodError) return c.json({ error: err.issues[0]?.message ?? "Invalid input", issues: err.issues }, 400);
  if (err instanceof AppError) return c.json({ error: err.message }, err.status as 400);
  if (err instanceof UploadError) return c.json({ error: err.message }, 400);
  console.error("[api]", err);
  return c.json({ error: "Something went wrong." }, 500);
});

function need(c: Context<Env>, roles?: Role[]) {
  const user = c.get("user");
  if (!user) throw new AppError("Please sign in first.", 401);
  if (roles && !roles.includes(user.role)) throw new AppError("You don't have access to this.", 403);
  return user;
}

async function needVendor(c: Context<Env>) {
  const user = need(c);
  const vendor = await db.vendor.findUnique({ where: { userId: user.id } });
  if (!vendor || vendor.status !== "APPROVED") throw new AppError("Your kitchen isn't approved yet.", 403);
  return { user, vendor };
}

// ───────────────────────────── Public catalogue ─────────────────────────────

app.get("/health", (c) => c.json({ ok: true }));

app.get("/config", async (c) => {
  const s = await db.settings.findUnique({ where: { id: "global" } });
  return c.json({
    currency: s?.currency ?? DEFAULT_CURRENCY,
    stripe: stripeEnabled(),
    contactPhone: s?.contactPhone,
    contactEmail: s?.contactEmail,
    // Which sign-in methods the app may offer. Phone codes need a real SMS gateway in production.
    signIn: {
      google: isGoogleConfigured(),
      apple: isAppleConfigured(),
      phone: Boolean(process.env.SMS_API_URL) || !env.isProduction,
      emailCode: !env.isProduction || (await emailConfigured()),
    },
  });
});

// ───────────────────────────── Google sign-in for the app ─────────────────────────────

app.get("/app-auth/start", async (c) => {
  const challenge = challengeSchema.parse(c.req.query("challenge"));
  if (!isGoogleConfigured()) throw new AppError("Google sign-in isn't set up yet.", 503);
  const res = await auth.api.signInSocial({
    body: {
      provider: "google",
      callbackURL: `${env.appUrl}/api/v1/app-auth/finish?challenge=${challenge}`,
      errorCallbackURL: `${env.appUrl}/api/v1/app-auth/finish?failed=1`,
      disableRedirect: true,
    },
    headers: c.req.raw.headers,
    asResponse: true,
  });
  const { url } = (await res.json()) as { url?: string };
  if (!res.ok || !url) throw new AppError("Couldn't start Google sign-in. Please try again.", 502);
  for (const cookie of res.headers.getSetCookie()) c.header("set-cookie", cookie, { append: true });
  return c.redirect(url);
});

app.get("/app-auth/finish", async (c) => {
  const challenge = challengeSchema.safeParse(c.req.query("challenge"));
  const user = c.get("user");
  if (c.req.query("failed") || c.req.query("error") || !challenge.success || !user) return c.redirect(`${APP_RETURN_URL}?error=1`);
  return c.redirect(`${APP_RETURN_URL}?code=${await createAppCode(user.id, challenge.data)}`);
});

app.post("/app-auth/token", async (c) => c.json(await exchangeAppCode(await c.req.json())));

app.get("/cities", async (c) => c.json(await listCities()));
app.get("/cuisines", async (c) => c.json(await listCuisines()));
app.get("/vendors/featured", async (c) => c.json(await getFeaturedVendors()));

app.get("/vendors", async (c) => {
  const q = c.req.query();
  return c.json(
    await searchVendors({ city: q.city, cuisine: q.cuisine, q: q.q, open: q.open === "1" || q.open === "true", sort: q.sort === "new" ? "new" : "rating" }),
  );
});

app.get("/vendors/:slug", async (c) => {
  const vendor = await getVendorPage(c.req.param("slug"));
  if (!vendor) return c.json({ error: "Kitchen not found." }, 404);
  const [{ reviews }, ratingBreakdownRows] = await Promise.all([listVendorReviews(vendor.id, 1, 6), ratingBreakdown(vendor.id)]);
  return c.json({ ...vendor, reviews, ratingBreakdown: ratingBreakdownRows });
});

/** Public reviews of a kitchen, newest first: ?page=1 (10 per page). */
app.get("/vendors/:slug/reviews", async (c) => {
  const vendor = await db.vendor.findFirst({ where: { slug: c.req.param("slug"), status: "APPROVED" }, select: { id: true } });
  if (!vendor) return c.json({ error: "Kitchen not found." }, 404);
  return c.json(await listVendorReviews(vendor.id, Math.max(1, Number(c.req.query("page")) || 1)));
});

app.get("/reviews/latest", async (c) => c.json(await latestReviews(10)));

const cartSchema = z.object({
  items: z.array(z.object({ menuItemId: z.string(), quantity: z.number().int().min(1).max(50) })).max(60),
  zoneId: z.string().nullish(),
});

app.post("/cart/quote", async (c) => {
  const body = cartSchema.parse(await c.req.json());
  return c.json(await quoteCart(body.items, body.zoneId));
});

// ───────────────────────────── Customer ─────────────────────────────

app.get("/me", async (c) => {
  const user = need(c);
  const [vendor, passwords] = await Promise.all([
    db.vendor.findUnique({ where: { userId: user.id }, select: { id: true, slug: true, status: true, kitchenName: true } }),
    db.account.count({ where: { userId: user.id, providerId: "credential" } }),
  ]);
  return c.json({
    id: user.id,
    name: user.name,
    email: user.email,
    phoneNumber: user.phoneNumber,
    image: user.image,
    role: user.role,
    hasPassword: passwords > 0,
    vendor,
  });
});

app.patch("/me", async (c) => {
  const user = need(c);
  const body = z.object({ name: z.string().trim().min(2).max(60) }).parse(await c.req.json());
  await db.user.update({ where: { id: user.id }, data: { name: body.name } });
  return c.json({ ok: true });
});

/** Profile photo: multipart "photo", or DELETE to remove it. */
app.post("/me/photo", async (c) => {
  const user = need(c);
  const form = await c.req.formData();
  const photo = form.get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new AppError("Attach a photo.");
  const image = await saveUpload(photo, { folder: "avatars", maxMb: 5 });
  await db.user.update({ where: { id: user.id }, data: { image } });
  return c.json({ image: publicUrl(image, 240) });
});

app.delete("/me/photo", async (c) => {
  await db.user.update({ where: { id: need(c).id }, data: { image: null } });
  return c.json({ ok: true });
});

/** Change the password ({ currentPassword, newPassword }) or set a first one ({ newPassword }). */
app.post("/me/password", async (c) => {
  const user = need(c);
  const body = z
    .object({ currentPassword: z.string().optional(), newPassword: z.string().min(8).max(128), revokeOtherSessions: z.boolean().optional() })
    .parse(await c.req.json());
  const hasPassword = (await db.account.count({ where: { userId: user.id, providerId: "credential" } })) > 0;
  try {
    if (hasPassword) {
      if (!body.currentPassword) throw new AppError("Enter your current password.");
      await auth.api.changePassword({
        body: { currentPassword: body.currentPassword, newPassword: body.newPassword, revokeOtherSessions: body.revokeOtherSessions ?? false },
        headers: c.req.raw.headers,
      });
    } else {
      await auth.api.setPassword({ body: { newPassword: body.newPassword }, headers: c.req.raw.headers });
    }
  } catch (err) {
    if (err instanceof APIError) throw new AppError(/invalid password/i.test(String(err.body?.message)) ? "Your current password is wrong." : String(err.body?.message ?? "Couldn't change the password."));
    throw err;
  }
  return c.json({ ok: true });
});

app.get("/addresses", async (c) => c.json(await listAddresses(need(c).id)));
app.post("/addresses", async (c) => c.json(await saveAddress(need(c).id, await c.req.json()), 201));
app.put("/addresses/:id", async (c) => c.json(await saveAddress(need(c).id, await c.req.json(), c.req.param("id"))));
app.delete("/addresses/:id", async (c) => {
  await deleteAddress(need(c).id, c.req.param("id"));
  return c.json({ ok: true });
});

app.post("/orders", async (c) => {
  const user = need(c);
  const { order, redirectUrl } = await placeOrder(user, await c.req.json());
  // For card payments the app opens paymentUrl (Stripe Checkout) in a browser.
  return c.json({ code: order.code, paymentUrl: order.paymentMethod === "STRIPE" ? redirectUrl : null }, 201);
});

app.get("/orders", async (c) => {
  const orders = await listCustomerOrders(need(c).id);
  return c.json(orders.map((o) => ({ ...o, status: overallStatus(o.parts) })));
});

app.get("/orders/:code", async (c) => {
  const user = need(c);
  const order = await getCustomerOrder(c.req.param("code"), user.id);
  if (!order) return c.json({ error: "Order not found." }, 404);
  // Where our own riders are, only while they carry this customer's food.
  const onTheWay = order.parts.filter((p) => p.status === "OUT_FOR_DELIVERY" && p.deliveryUserId).map((p) => p.deliveryUserId!);
  const [locations, destination] = await Promise.all([riderLocations(onTheWay), onTheWay.length ? postcodePoint(order.addressPostcode) : null]);
  return c.json({
    ...order,
    destination,
    status: overallStatus(order.parts),
    parts: order.parts.map(({ deliveries, ...p }) => ({
      ...p,
      delivery: deliveries[0] ?? null, // Parcelo rider, tracking link and the delivery code to give the rider
      riderLocation: p.status === "OUT_FOR_DELIVERY" && p.deliveryUserId ? (locations.get(p.deliveryUserId) ?? null) : null,
      canCancel: allowedNext(p.status, "CUSTOMER").includes("CANCELLED"),
    })),
  });
});

// Parcel chat is proxied server-side so neither Parcelo API credentials nor other customers' refs
// reach the browser. Customers can speak as customer; the kitchen account speaks as sender.
async function chatDelivery(c: Context<Env>, id: string) {
  const user = need(c);
  const delivery = await db.delivery.findUnique({
    where: { id },
    include: { vendorOrder: { include: { order: { select: { customerId: true } }, vendor: { select: { userId: true, kitchenName: true } } } } },
  });
  if (!delivery || !delivery.trackingCode) throw new AppError("Delivery chat is unavailable.", 404);
  const side: "customer" | "sender" | null = user.role === "CUSTOMER" && delivery.vendorOrder.order.customerId === user.id
    ? "customer"
    : user.role === "VENDOR" && delivery.vendorOrder.vendor.userId === user.id
      ? "sender"
      : null;
  if (!side) throw new AppError("You don't have access to this chat.", 403);
  return { delivery, side, name: side === "sender" ? delivery.vendorOrder.vendor.kitchenName : user.name };
}

app.get("/deliveries/:id/messages", async (c) => {
  const { delivery } = await chatDelivery(c, c.req.param("id"));
  try {
    return c.json(await parcelo.messages(delivery.trackingCode!));
  } catch (err) {
    if (err instanceof ParceloError) throw new AppError(err.message, err.status >= 400 && err.status < 500 ? err.status : 502);
    throw err;
  }
});

app.post("/deliveries/:id/messages", async (c) => {
  const { delivery, side, name } = await chatDelivery(c, c.req.param("id"));
  const body = z.object({ body: z.string().trim().min(1).max(1000) }).parse(await c.req.json());
  try {
    return c.json(await parcelo.sendMessage(delivery.trackingCode!, body.body, side, name), 201);
  } catch (err) {
    if (err instanceof ParceloError) throw new AppError(err.message, err.status >= 400 && err.status < 500 ? err.status : 502);
    throw err;
  }
});

app.post("/orders/parts/:id/cancel", async (c) => {
  const user = need(c);
  await changeStatus(c.req.param("id"), "CANCELLED", { id: user.id, role: "CUSTOMER" }, { note: "Cancelled by customer" });
  return c.json({ ok: true });
});

app.post("/reviews", async (c) => {
  await createReview(need(c).id, await c.req.json());
  return c.json({ ok: true }, 201);
});

// ───────────────────────────── Vendor ─────────────────────────────

app.post("/vendor/apply", async (c) => {
  const user = need(c);
  const form = await c.req.formData();
  const doc = form.get("idDocument");
  if (!(doc instanceof File) || doc.size === 0) throw new AppError("Upload your ID or food licence.");
  const data = JSON.parse(String(form.get("data") ?? "{}"));
  const key = await saveUpload(doc, { folder: "id-documents", private: true, allowPdf: true, maxMb: 8 });
  const id = await applyAsVendor(user, data, key);
  return c.json({ id }, 201);
});

app.get("/vendor/me", async (c) => {
  const user = need(c);
  const vendor = await db.vendor.findUnique({
    where: { userId: user.id },
    include: { city: true, cuisines: { include: { cuisine: true } }, zones: { include: { zone: true } } },
  });
  if (!vendor) return c.json({ error: "No kitchen yet." }, 404);
  // The ID document stays private.
  return c.json({ ...vendor, idDocumentKey: undefined });
});

/** Edit the kitchen's details (JSON, same fields as the application). */
app.put("/vendor/profile", async (c) => {
  const { vendor } = await needVendor(c);
  await updateVendorProfile(vendor.id, await c.req.json());
  return c.json({ ok: true });
});

/** Cover photo: multipart "photo". */
app.post("/vendor/cover", async (c) => {
  const { vendor } = await needVendor(c);
  const photo = (await c.req.formData()).get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new AppError("Attach a photo.");
  const image = await saveUpload(photo, { folder: "kitchens" });
  await db.vendor.update({ where: { id: vendor.id }, data: { coverImage: image } });
  return c.json({ image: publicUrl(image, 800) });
});

app.post("/vendor/categories", async (c) => {
  const { vendor } = await needVendor(c);
  const { name } = z.object({ name: z.string() }).parse(await c.req.json());
  return c.json(await createCategory(vendor.id, name), 201);
});

app.delete("/vendor/categories/:id", async (c) => {
  const { vendor } = await needVendor(c);
  await deleteCategory(vendor.id, c.req.param("id"));
  return c.json({ ok: true });
});

app.put("/vendor/availability", async (c) => {
  const { vendor } = await needVendor(c);
  await setAvailability(vendor.id, await c.req.json());
  return c.json({ ok: true });
});

const ACTIVE: VendorOrderStatus[] = ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"];

app.get("/vendor/orders", async (c) => {
  const { vendor } = await needVendor(c);
  const scope = c.req.query("scope") ?? "active";
  const parts = await db.vendorOrder.findMany({
    where: { vendorId: vendor.id, status: scope === "active" ? { in: ACTIVE } : { notIn: [...ACTIVE, "AWAITING_PAYMENT"] } },
    orderBy: scope === "active" ? { readyBy: "asc" } : { updatedAt: "desc" },
    take: 100,
    include: {
      items: true,
      order: { select: { code: true, recipient: true, zoneName: true, cityName: true, scheduledFor: true, paymentMethod: true, addressNotes: true } },
      deliveries: { orderBy: { attempt: "desc" }, take: 1, select: vendorDeliverySelect },
    },
  });
  return c.json(parts.map(({ deliveries, ...p }) => ({ ...p, delivery: deliveries[0] ?? null, next: allowedNext(p.status, "VENDOR") })));
});

const statusBody = z.object({
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
  reason: z.string().max(300).optional(),
  note: z.string().max(300).optional(),
});

app.post("/vendor/orders/:id/status", async (c) => {
  const { user } = await needVendor(c);
  const body = statusBody.parse(await c.req.json());
  await changeStatus(c.req.param("id"), body.status, { id: user.id, role: "VENDOR" }, body);
  return c.json({ ok: true });
});

app.get("/vendor/menu", async (c) => {
  const { vendor } = await needVendor(c);
  const [categories, items] = await Promise.all([
    db.menuCategory.findMany({ where: { vendorId: vendor.id }, orderBy: { sortOrder: "asc" } }),
    db.menuItem.findMany({ where: { vendorId: vendor.id, archived: false }, orderBy: { name: "asc" } }),
  ]);
  return c.json({ categories, items });
});

/** Multipart: "data" (JSON) and an optional "image" file. */
async function readItem(c: Context<Env>) {
  const form = await c.req.formData();
  const image = form.get("image");
  const stored = image instanceof File && image.size > 0 ? await saveUpload(image, { folder: "dishes" }) : undefined;
  return { data: JSON.parse(String(form.get("data") ?? "{}")), image: stored };
}

app.post("/vendor/menu/items", async (c) => {
  const { vendor } = await needVendor(c);
  const { data, image } = await readItem(c);
  return c.json(await createMenuItem(vendor.id, data, image), 201);
});

app.put("/vendor/menu/items/:id", async (c) => {
  const { vendor } = await needVendor(c);
  const { data, image } = await readItem(c);
  return c.json(await updateMenuItem(vendor.id, c.req.param("id"), data, image));
});

/** Dish photo on its own: multipart "photo", or DELETE to remove it. */
app.post("/vendor/menu/items/:id/photo", async (c) => {
  const { vendor } = await needVendor(c);
  const photo = (await c.req.formData()).get("photo");
  if (!(photo instanceof File) || photo.size === 0) throw new AppError("Attach a photo.");
  const image = await saveUpload(photo, { folder: "dishes" });
  await setItemImage(vendor.id, c.req.param("id"), image);
  return c.json({ image: publicUrl(image, 400) });
});

app.delete("/vendor/menu/items/:id/photo", async (c) => {
  const { vendor } = await needVendor(c);
  await setItemImage(vendor.id, c.req.param("id"), null);
  return c.json({ ok: true });
});

app.patch("/vendor/menu/items/:id/availability", async (c) => {
  const { vendor } = await needVendor(c);
  const { isAvailable } = z.object({ isAvailable: z.boolean() }).parse(await c.req.json());
  await setItemAvailable(vendor.id, c.req.param("id"), isAvailable);
  return c.json({ ok: true });
});

app.delete("/vendor/menu/items/:id", async (c) => {
  const { vendor } = await needVendor(c);
  await archiveMenuItem(vendor.id, c.req.param("id"));
  return c.json({ ok: true });
});

app.get("/vendor/earnings", async (c) => {
  const { vendor } = await needVendor(c);
  const [balance, parts, payouts] = await Promise.all([
    vendorBalance(vendor.id),
    db.vendorOrder.findMany({
      where: { vendorId: vendor.id, status: "DELIVERED" },
      orderBy: { deliveredAt: "desc" },
      take: 100,
      select: { id: true, subtotal: true, commissionAmount: true, platformCharge: true, vendorEarning: true, deliveredAt: true, order: { select: { code: true } } },
    }),
    db.payout.findMany({ where: { vendorId: vendor.id }, orderBy: { paidAt: "desc" } }),
  ]);
  return c.json({ balance, orders: parts, payouts });
});

app.get("/vendor/reviews", async (c) => {
  const { vendor } = await needVendor(c);
  return c.json(
    await db.review.findMany({
      where: { vendorId: vendor.id, hidden: false },
      orderBy: { createdAt: "desc" },
      include: { customer: { select: { name: true } } },
    }),
  );
});

app.get("/vendor/promotions", async (c) => {
  const { vendor } = await needVendor(c);
  const [slots, mine] = await Promise.all([
    slotsWithAvailability(),
    db.promotionBooking.findMany({ where: { vendorId: vendor.id }, orderBy: { startDate: "desc" }, include: { slot: true } }),
  ]);
  return c.json({ slots, bookings: mine });
});

app.post("/vendor/promotions/book", async (c) => {
  const { vendor } = await needVendor(c);
  const body = z.object({ slotId: z.string(), startDate: z.iso.date() }).parse(await c.req.json());
  const url = await bookSlot(vendor.id, body.slotId, new Date(`${body.startDate}T00:00:00Z`));
  return c.json({ paymentUrl: url });
});

// ───────────────────────────── Delivery staff ─────────────────────────────

app.get("/delivery/orders", async (c) => {
  const user = need(c, ["DELIVERY", "ADMIN"]);
  const parts = await db.vendorOrder.findMany({
    where: {
      status: { in: ["READY", "OUT_FOR_DELIVERY", "PREPARING"] },
      OR: [{ deliveryUserId: null }, { deliveryUserId: user.id }],
    },
    orderBy: { readyBy: "asc" },
    include: { items: true, vendor: { select: { kitchenName: true, phone: true, address: true } }, order: true },
  });
  return c.json(parts.map((p) => ({ ...p, next: allowedNext(p.status, "DELIVERY") })));
});

app.post("/delivery/orders/:id/status", async (c) => {
  const user = need(c, ["DELIVERY", "ADMIN"]);
  const body = statusBody.parse(await c.req.json());
  await changeStatus(c.req.param("id"), body.status, { id: user.id, role: "DELIVERY" }, body);
  if (body.status === "DELIVERED") await forgetIfDone(user.id);
  return c.json({ ok: true });
});

/** The rider's position, sent by the app also from the background. { active: false } tells it to stop. */
app.post("/delivery/location", async (c) => {
  const user = need(c, ["DELIVERY", "ADMIN"]);
  return c.json({ active: await saveRiderLocation(user.id, await c.req.json()) });
});

// ───────────────────────────── Admin ─────────────────────────────

app.route("/admin", adminApi);

// ───────────────────────────── Notifications (the bell) ─────────────────────────────

app.get("/notifications", async (c) => {
  const user = need(c);
  const take = Math.min(50, Math.max(1, Number(c.req.query("take") ?? 20) || 20));
  return c.json(await inbox.list(user.id, take));
});

app.post("/notifications/read", async (c) => {
  const user = need(c);
  const body = z.object({ ids: z.array(z.string()).max(100).optional() }).parse(await c.req.json().catch(() => ({})));
  await inbox.markRead(user.id, body.ids);
  live.changed([user.id], ["notifications"]); // the user's other tabs and devices
  return c.json({ ok: true });
});

// ───────────────────────────── Webhooks ─────────────────────────────

app.post("/webhooks/stripe", async (c) => {
  try {
    const type = await handleStripeWebhook(await c.req.text(), c.req.header("stripe-signature") ?? null);
    return c.json({ received: true, type });
  } catch (err) {
    console.error("[stripe webhook]", err);
    return c.json({ error: "Invalid webhook" }, 400);
  }
});

// Parcelo calls this when a parcel changes. Signed with the webhook secret; answered fast, never blocking Parcelo.
app.post("/webhooks/parcelo", async (c) => {
  const raw = await c.req.text();
  if (!verifyParceloSignature(raw, c.req.header("parcelo-signature"))) return c.json({ error: "Bad signature" }, 401);
  let event: Parameters<typeof handleParceloWebhook>[0];
  try {
    event = JSON.parse(raw);
  } catch {
    return c.json({ error: "Bad JSON" }, 400);
  }
  try {
    return c.json({ received: true, result: await handleParceloWebhook(event) });
  } catch (err) {
    console.error("[parcelo webhook]", err);
    return c.json({ error: "Try again" }, 500); // Parcelo retries after 10s, 1m and 5m
  }
});

app.notFound((c) => c.json({ error: "Not found", docs: `${env.appUrl}/api/v1/health` }, 404));

export default app;
