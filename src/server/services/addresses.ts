import "server-only";
import { z } from "zod";
import { normalizePhone } from "@/lib/auth/phone";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(30).default("Home"),
  recipient: z.string().trim().min(2, "Enter the recipient's name.").max(60),
  phone: z
    .string()
    .trim()
    .transform((v, ctx) => {
      const n = normalizePhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: "Enter a valid mobile number, e.g. 07700 900123." });
      return n ?? "";
    }),
  line1: z.string().trim().min(5, "Enter the full address: house, road, area.").max(200),
  // Postcode or area name: the courier (Parcelo) finds the door with it.
  postcode: z.string().trim().max(80).optional().transform((v) => v || null),
  notes: z.string().trim().max(200).optional(),
  zoneId: z.string().min(1, "Choose your delivery zone."),
  isDefault: z.boolean().default(false),
});

export async function listAddresses(userId: string) {
  return db.address.findMany({
    where: { userId },
    include: { zone: { include: { city: true } } },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
}

export async function saveAddress(userId: string, raw: unknown, id?: string) {
  const input = addressSchema.parse(raw);
  const zone = await db.zone.findFirst({ where: { id: input.zoneId, active: true, city: { active: true } } });
  if (!zone) throw new AppError("We don't deliver to that zone yet.");
  const count = await db.address.count({ where: { userId } });
  const isDefault = input.isDefault || count === 0;

  return db.$transaction(async (tx) => {
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    if (id) {
      const own = await tx.address.findFirst({ where: { id, userId } });
      if (!own) throw new AppError("Address not found.", 404);
      return tx.address.update({ where: { id }, data: { ...input, isDefault: isDefault || own.isDefault } });
    }
    return tx.address.create({ data: { ...input, isDefault, userId } });
  });
}

export async function deleteAddress(userId: string, id: string) {
  await db.address.deleteMany({ where: { id, userId } });
}
