"use server";

import { redirect } from "next/navigation";
import { AppError, actionUser } from "@/server/auth";
import { db } from "@/server/db";
import { saveUpload } from "@/server/storage";
import { changeStatus } from "@/server/services/orders";
import { bookSlot } from "@/server/services/promotions";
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
import type { VendorOrderStatus } from "@/generated/prisma/enums";
import { bool, file, money, num, run, str, type ActionResult } from "./result";

async function myVendor(approved = true) {
  const user = await actionUser();
  const vendor = await db.vendor.findUnique({ where: { userId: user.id } });
  if (!vendor) throw new AppError("You don't have a kitchen yet.", 403);
  if (approved && vendor.status !== "APPROVED") throw new AppError("Your kitchen isn't approved yet.", 403);
  return { user, vendor };
}

function profileFrom(form: FormData) {
  return {
    kitchenName: str(form, "kitchenName"),
    cookName: str(form, "cookName"),
    phone: str(form, "phone"),
    email: str(form, "email"),
    bio: str(form, "bio"),
    story: str(form, "story"),
    address: str(form, "address"),
    postcode: str(form, "postcode"),
    cityId: str(form, "cityId"),
    cuisineIds: form.getAll("cuisineIds").map(String),
    zoneIds: form.getAll("zoneIds").map(String),
  };
}

export async function applyAction(_: unknown, form: FormData): Promise<ActionResult> {
  const result = await run(async () => {
    const user = await actionUser();
    const doc = file(form, "idDocument");
    if (!doc) throw new AppError("Upload a photo or PDF of your NID or food licence.");
    const data = profileFrom(form);
    // Validate before uploading, so a typo doesn't store a document.
    const { profileSchema } = await import("@/server/services/vendors");
    profileSchema.parse(data);
    const key = await saveUpload(doc, { folder: "id-documents", private: true, allowPdf: true, maxMb: 8 });
    await applyAsVendor(user, data, key);
  });
  if (result.ok) redirect("/vendor");
  return result;
}

export async function updateProfileAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const { vendor } = await myVendor(false);
    await updateVendorProfile(vendor.id, profileFrom(form));
    const cover = file(form, "cover");
    const newPhotos = form.getAll("photos").filter((p): p is File => p instanceof File && p.size > 0);
    const removed = new Set(form.getAll("removePhoto").map(String));
    if (cover || newPhotos.length || removed.size) {
      const kept = vendor.photos.filter((p) => !removed.has(p));
      if (kept.length + newPhotos.length > 8) throw new AppError("You can have up to 8 kitchen photos.");
      const uploaded = [];
      for (const p of newPhotos) uploaded.push(await saveUpload(p, { folder: "kitchens" }));
      await db.vendor.update({
        where: { id: vendor.id },
        data: {
          photos: [...kept, ...uploaded],
          ...(cover ? { coverImage: await saveUpload(cover, { folder: "kitchens" }) } : {}),
        },
      });
    }
  }, "Profile saved.");
}

export async function availabilityAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const { vendor } = await myVendor();
    await setAvailability(vendor.id, { isOpen: bool(form, "isOpen"), minNoticeMins: num(form, "minNoticeMins") ?? 0 });
  }, "Saved.");
}

export async function toggleOpenAction(isOpen: boolean) {
  return run(async () => {
    const { vendor } = await myVendor();
    await setAvailability(vendor.id, { isOpen, minNoticeMins: vendor.minNoticeMins });
  });
}

export async function saveMenuItemAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const { vendor } = await myVendor();
    const limit = num(form, "dailyLimit");
    const data = {
      name: str(form, "name"),
      description: str(form, "description"),
      price: money(form, "price"),
      categoryId: str(form, "categoryId") || null,
      isAvailable: bool(form, "isAvailable"),
      dailyLimit: limit && limit > 0 ? limit : null,
    };
    const img = file(form, "image");
    const image = img ? await saveUpload(img, { folder: "dishes" }) : bool(form, "removeImage") ? null : undefined;
    const id = str(form, "id");
    if (id) await updateMenuItem(vendor.id, id, data, image);
    else await createMenuItem(vendor.id, data, image ?? null);
  }, "Dish saved.");
}

/** One-click dish photo: upload ("photo") or remove ("remove"). */
export async function itemPhotoAction(itemId: string, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const { vendor } = await myVendor();
    const photo = file(form, "photo");
    if (photo) await setItemImage(vendor.id, itemId, await saveUpload(photo, { folder: "dishes" }));
    else if (bool(form, "remove")) await setItemImage(vendor.id, itemId, null);
    else throw new AppError("Choose a photo.");
  }, "Photo updated.");
}

export async function toggleItemAction(itemId: string, isAvailable: boolean) {
  return run(async () => {
    const { vendor } = await myVendor();
    await setItemAvailable(vendor.id, itemId, isAvailable);
  });
}

export async function archiveItemAction(itemId: string) {
  return run(async () => {
    const { vendor } = await myVendor();
    await archiveMenuItem(vendor.id, itemId);
  }, "Dish removed.");
}

export async function addCategoryAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const { vendor } = await myVendor();
    await createCategory(vendor.id, str(form, "name"));
  }, "Category added.");
}

export async function deleteCategoryAction(id: string) {
  return run(async () => {
    const { vendor } = await myVendor();
    await deleteCategory(vendor.id, id);
  });
}

export async function vendorStatusAction(partId: string, status: VendorOrderStatus, reason?: string) {
  return run(async () => {
    const { user } = await myVendor();
    await changeStatus(partId, status, { id: user.id, role: "VENDOR" }, { reason });
  });
}

export async function bookPromotionAction(_: unknown, form: FormData): Promise<ActionResult> {
  const result = await run(async () => {
    const { vendor } = await myVendor();
    const start = str(form, "startDate");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) throw new AppError("Choose a start date.");
    return bookSlot(vendor.id, str(form, "slotId"), new Date(`${start}T00:00:00Z`));
  });
  if (result.ok && result.data) redirect(result.data);
  return result.ok ? { ok: true } : result;
}
