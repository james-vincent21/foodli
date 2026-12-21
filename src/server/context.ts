import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { requireRole, requireUser } from "./auth";
import { db } from "./db";

/** The signed-in cook and their kitchen, read once per request. Redirects if there is none. */
export const getMyVendor = cache(async () => {
  await connection();
  const user = await requireUser("/vendor");
  const vendor = await db.vendor.findUnique({
    where: { userId: user.id },
    include: { city: true, cuisines: { include: { cuisine: true } }, zones: { include: { zone: true } } },
  });
  return { user, vendor };
});

export const requireAdmin = cache(async () => {
  await connection();
  return requireRole(["ADMIN"], "/admin");
});

export const requireDelivery = cache(async () => {
  await connection();
  return requireRole(["DELIVERY", "ADMIN"], "/delivery");
});
