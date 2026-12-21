"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { actionUser } from "@/server/auth";
import { db } from "@/server/db";
import { deleteAddress, saveAddress } from "@/server/services/addresses";
import { placeOrder, quoteCart } from "@/server/services/checkout";
import { changeStatus } from "@/server/services/orders";
import { createReview } from "@/server/services/reviews";
import { bool, run, str, type ActionResult } from "./result";

export async function saveAddressAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await actionUser();
    await saveAddress(
      user.id,
      {
        label: str(form, "label") || "Home",
        recipient: str(form, "recipient"),
        phone: str(form, "phone"),
        line1: str(form, "line1"),
        postcode: str(form, "postcode"),
        notes: str(form, "notes") || undefined,
        zoneId: str(form, "zoneId"),
        isDefault: bool(form, "isDefault"),
      },
      str(form, "id") || undefined,
    );
  }, "Address saved.");
}

export async function deleteAddressAction(id: string) {
  return run(async () => {
    const user = await actionUser();
    await deleteAddress(user.id, id);
  });
}

export async function updateNameAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await actionUser();
    const name = z.string().trim().min(2, "Enter your name.").max(60).parse(str(form, "name"));
    await db.user.update({ where: { id: user.id }, data: { name } });
  }, "Saved.");
}

export async function quoteCartAction(items: { menuItemId: string; quantity: number }[], zoneId?: string | null) {
  return quoteCart(items.slice(0, 60), zoneId);
}

export async function placeOrderAction(input: unknown): Promise<ActionResult<{ redirectUrl: string }>> {
  return run(async () => {
    const user = await actionUser();
    const { redirectUrl } = await placeOrder(user, input);
    return { redirectUrl };
  });
}

export async function cancelPartAction(partId: string) {
  return run(async () => {
    const user = await actionUser();
    await changeStatus(partId, "CANCELLED", { id: user.id, role: "CUSTOMER" }, { note: "Cancelled by customer" });
  }, "Cancelled.");
}

export async function reviewAction(_: unknown, form: FormData): Promise<ActionResult> {
  return run(async () => {
    const user = await actionUser();
    await createReview(user.id, { partId: str(form, "partId"), rating: Number(str(form, "rating")), comment: str(form, "comment") });
  }, "Thanks! Your review is live on the kitchen page.");
}

export async function goToVendorDashboard() {
  redirect("/vendor");
}
