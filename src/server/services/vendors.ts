import "server-only";
import { z } from "zod";
import type { VendorStatus } from "@/generated/prisma/enums";
import { normalizePhone } from "@/lib/auth/phone";
import { normalizeUkPostcode } from "@/lib/postcode";
import type { CurrentUser } from "@/server/auth";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { notify } from "@/server/notifications";
import { ukPostcodeExists } from "@/server/postcodes";
import { inbox, live } from "@/server/realtime";

export function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .slice(0, 50) || "kitchen";
}

async function uniqueSlug(base: string, excludeId?: string) {
  const root = slugify(base);
  for (let i = 0; i < 50; i++) {
    const slug = i === 0 ? root : `${root}-${i + 1}`;
    const found = await db.vendor.findUnique({ where: { slug } });
    if (!found || found.id === excludeId) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

const phone = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const n = normalizePhone(v);
    if (!n) ctx.addIssue({ code: "custom", message: "Enter a valid mobile number, e.g. 07700 900123." });
    return n ?? "";
  });

export const profileSchema = z.object({
  kitchenName: z.string().trim().min(2, "Enter your kitchen's name.").max(60),
  cookName: z.string().trim().min(2, "Enter your name.").max(60),
  phone,
  email: z.email("Enter a valid email.").optional().or(z.literal("")),
  bio: z.string().trim().max(160).default(""),
  story: z.string().trim().max(3000).default(""),
  address: z.string().trim().min(5, "Enter your kitchen's address.").max(200),
  // Parcelo finds the nearest rider from this point, so it must be the kitchen's real postcode.
  postcode: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const pc = normalizeUkPostcode(v);
      if (!pc) ctx.addIssue({ code: "custom", message: "Enter your kitchen's UK postcode, e.g. E1 1BB." });
      return pc ?? "";
    }),
  cityId: z.string().min(1, "Choose your city."),
  cuisineIds: z.array(z.string()).min(1, "Choose at least one cuisine.").max(8),
  zoneIds: z.array(z.string()).min(1, "Choose at least one zone you deliver to."),
});

/** Riders are sent to this postcode: refuse one that doesn't exist. */
async function checkPostcode(postcode: string) {
  if ((await ukPostcodeExists(postcode)) === false) {
    throw new AppError(`We couldn't find the postcode ${postcode}. Check it: riders are sent there to collect your food.`);
  }
}

async function checkPlaces(cityId: string, zoneIds: string[], cuisineIds: string[]) {
  const zones = await db.zone.findMany({ where: { id: { in: zoneIds }, cityId } });
  if (zones.length !== zoneIds.length) throw new AppError("Choose zones in your own city.");
  const cuisines = await db.cuisine.count({ where: { id: { in: cuisineIds } } });
  if (cuisines !== cuisineIds.length) throw new AppError("Choose cuisines from the list.");
}

/** A customer applies to open a kitchen. Admin then approves it. */
export async function applyAsVendor(user: CurrentUser, raw: unknown, idDocumentKey: string) {
  const input = profileSchema.parse(raw);
  const existing = await db.vendor.findUnique({ where: { userId: user.id } });
  if (existing && existing.status !== "REJECTED") throw new AppError("You have already applied.");
  await checkPlaces(input.cityId, input.zoneIds, input.cuisineIds);
  await checkPostcode(input.postcode);

  const data = {
    kitchenName: input.kitchenName,
    cookName: input.cookName,
    phone: input.phone,
    email: input.email || user.email,
    bio: input.bio,
    story: input.story,
    address: input.address,
    postcode: input.postcode,
    cityId: input.cityId,
    idDocumentKey,
    status: "PENDING" as const,
    statusNote: null,
  };
  const relations = {
    cuisines: { create: input.cuisineIds.map((cuisineId) => ({ cuisineId })) },
    zones: { create: input.zoneIds.map((zoneId) => ({ zoneId })) },
  };

  if (existing) {
    // Re-applying after a rejection.
    await db.$transaction([
      db.vendorCuisine.deleteMany({ where: { vendorId: existing.id } }),
      db.vendorZone.deleteMany({ where: { vendorId: existing.id } }),
      db.vendor.update({ where: { id: existing.id }, data: { ...data, ...relations } }),
    ]);
    await newApplication(input.kitchenName, true);
    return existing.id;
  }
  const vendor = await db.vendor.create({
    data: { ...data, ...relations, userId: user.id, slug: await uniqueSlug(input.kitchenName) },
  });
  await newApplication(input.kitchenName, false);
  return vendor.id;
}

async function newApplication(kitchen: string, again: boolean) {
  await inbox.pushAdmins({ kind: "kitchen", title: again ? `${kitchen} applied again` : `New kitchen application: ${kitchen}`, body: "Check the details and approve or reject it.", url: "/admin/vendors?status=PENDING" });
  live.changed([], ["kitchens"], { admins: true });
}

export async function updateVendorProfile(vendorId: string, raw: unknown) {
  const input = profileSchema.parse(raw);
  await checkPlaces(input.cityId, input.zoneIds, input.cuisineIds);
  await checkPostcode(input.postcode);
  const current = await db.vendor.findUniqueOrThrow({ where: { id: vendorId } });
  await db.$transaction([
    db.vendorCuisine.deleteMany({ where: { vendorId } }),
    db.vendorZone.deleteMany({ where: { vendorId } }),
    db.vendor.update({
      where: { id: vendorId },
      data: {
        kitchenName: input.kitchenName,
        cookName: input.cookName,
        phone: input.phone,
        email: input.email || null,
        bio: input.bio,
        story: input.story,
        address: input.address,
        postcode: input.postcode,
        cityId: input.cityId,
        slug: current.kitchenName === input.kitchenName ? current.slug : await uniqueSlug(input.kitchenName, vendorId),
        cuisines: { create: input.cuisineIds.map((cuisineId) => ({ cuisineId })) },
        zones: { create: input.zoneIds.map((zoneId) => ({ zoneId })) },
      },
    }),
  ]);
}

export const availabilitySchema = z.object({
  isOpen: z.boolean(),
  minNoticeMins: z.number().int().min(0).max(60 * 48),
});

export async function setAvailability(vendorId: string, raw: unknown) {
  const input = availabilitySchema.parse(raw);
  await db.vendor.update({ where: { id: vendorId }, data: input });
}

// ───────────────────────────── Menu ─────────────────────────────

export const menuItemSchema = z.object({
  name: z.string().trim().min(2, "Enter the dish name.").max(80),
  description: z.string().trim().max(400).default(""),
  price: z.number().int().positive("Enter a price."),
  categoryId: z.string().nullish(),
  isAvailable: z.boolean().default(true),
  dailyLimit: z.number().int().min(1).max(10000).nullish(),
});

async function checkCategory(vendorId: string, categoryId?: string | null) {
  if (!categoryId) return null;
  const c = await db.menuCategory.findFirst({ where: { id: categoryId, vendorId } });
  if (!c) throw new AppError("Choose one of your categories.");
  return c.id;
}

export async function createMenuItem(vendorId: string, raw: unknown, image?: string | null) {
  const input = menuItemSchema.parse(raw);
  return db.menuItem.create({
    data: { ...input, categoryId: await checkCategory(vendorId, input.categoryId), dailyLimit: input.dailyLimit ?? null, vendorId, image: image ?? null },
  });
}

export async function updateMenuItem(vendorId: string, itemId: string, raw: unknown, image?: string | null) {
  const input = menuItemSchema.parse(raw);
  const item = await db.menuItem.findFirst({ where: { id: itemId, vendorId } });
  if (!item) throw new AppError("Dish not found.", 404);
  return db.menuItem.update({
    where: { id: itemId },
    data: {
      ...input,
      categoryId: await checkCategory(vendorId, input.categoryId),
      dailyLimit: input.dailyLimit ?? null,
      ...(image !== undefined ? { image } : {}),
    },
  });
}

/** Sets or clears a dish photo on its own, without touching the rest of the dish. */
export async function setItemImage(vendorId: string, itemId: string, image: string | null) {
  const { count } = await db.menuItem.updateMany({ where: { id: itemId, vendorId, archived: false }, data: { image } });
  if (!count) throw new AppError("Dish not found.", 404);
}

export async function setItemAvailable(vendorId: string, itemId: string, isAvailable: boolean) {
  const { count } = await db.menuItem.updateMany({ where: { id: itemId, vendorId }, data: { isAvailable } });
  if (!count) throw new AppError("Dish not found.", 404);
}

/** Dishes are archived, not deleted, so past orders keep their link. */
export async function archiveMenuItem(vendorId: string, itemId: string) {
  const { count } = await db.menuItem.updateMany({ where: { id: itemId, vendorId }, data: { archived: true, isAvailable: false } });
  if (!count) throw new AppError("Dish not found.", 404);
}

export async function createCategory(vendorId: string, name: string) {
  const n = name.trim().slice(0, 40);
  if (n.length < 2) throw new AppError("Enter a category name.");
  const count = await db.menuCategory.count({ where: { vendorId } });
  try {
    return await db.menuCategory.create({ data: { vendorId, name: n, sortOrder: count } });
  } catch {
    throw new AppError("You already have that category.");
  }
}

export async function deleteCategory(vendorId: string, categoryId: string) {
  await db.menuCategory.deleteMany({ where: { id: categoryId, vendorId } });
}

// ───────────────────────────── Admin ─────────────────────────────

export async function setVendorStatus(vendorId: string, status: VendorStatus, note?: string) {
  const vendor = await db.vendor.findUnique({ where: { id: vendorId }, include: { user: true } });
  if (!vendor) throw new AppError("Vendor not found.", 404);

  await db.$transaction(async (tx) => {
    await tx.vendor.update({
      where: { id: vendorId },
      data: {
        status,
        statusNote: note?.trim() || null,
        ...(status === "APPROVED" && !vendor.approvedAt ? { approvedAt: new Date() } : {}),
      },
    });
    // Approval makes the account a vendor account; admins keep their role.
    if (status === "APPROVED" && vendor.user.role === "CUSTOMER") {
      await tx.user.update({ where: { id: vendor.userId }, data: { role: "VENDOR" } });
    }
  });

  const vars = { name: vendor.cookName.split(" ")[0], kitchen: vendor.kitchenName, note: note?.trim() || "", url: `${env.appUrl}/vendor` };
  const to = { phone: vendor.phone, email: vendor.email ?? vendor.user.email };
  const key = ({ APPROVED: "vendor_approved", REJECTED: "vendor_rejected", SUSPENDED: "vendor_suspended" } as const)[
    status as "APPROVED"
  ];
  if (key) await notify(key, to, vars).catch((e) => console.error("[notify]", e));
  const title = ({ APPROVED: `${vendor.kitchenName} is approved: welcome to foodli!`, REJECTED: `Your kitchen application wasn't approved`, SUSPENDED: `${vendor.kitchenName} is suspended` } as const)[status as "APPROVED"];
  if (title) await inbox.push([vendor.userId], { kind: "kitchen", title, body: note?.trim() || "", url: status === "REJECTED" ? "/become-a-cook" : "/vendor" });
  live.changed([vendor.userId], ["kitchens"], { admins: true });
}
