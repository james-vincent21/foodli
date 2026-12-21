"use server";

import { actionUser } from "@/server/auth";
import { db } from "@/server/db";
import { changeStatus } from "@/server/services/orders";
import { run } from "./result";

export async function deliveryStatusAction(partId: string, status: "OUT_FOR_DELIVERY" | "DELIVERED") {
  return run(async () => {
    const user = await actionUser(["DELIVERY", "ADMIN"]);
    await changeStatus(partId, status, { id: user.id, role: user.role === "ADMIN" ? "ADMIN" : "DELIVERY" });
  });
}

export async function deliveryNoteAction(partId: string, note: string) {
  return run(async () => {
    await actionUser(["DELIVERY", "ADMIN"]);
    await db.vendorOrder.update({ where: { id: partId }, data: { deliveryNotes: note.slice(0, 500) || null } });
  }, "Note saved.");
}
