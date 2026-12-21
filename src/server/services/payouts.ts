import "server-only";
import { z } from "zod";
import { AppError } from "@/server/errors";
import { db } from "@/server/db";
import { formatMoney } from "@/lib/money";
import { inbox, live } from "@/server/realtime";

/**
 * Vendor money. A delivered part adds its vendorEarning (subtotal − commission − platform charge)
 * to the vendor's balance; payouts recorded by admin subtract from it.
 */
export async function vendorBalance(vendorId: string) {
  const [earned, paid, pending] = await Promise.all([
    db.vendorOrder.aggregate({
      where: { vendorId, status: "DELIVERED" },
      _sum: { vendorEarning: true, subtotal: true, commissionAmount: true, platformCharge: true },
      _count: true,
    }),
    db.payout.aggregate({ where: { vendorId }, _sum: { amount: true } }),
    db.vendorOrder.aggregate({
      where: { vendorId, status: { in: ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] } },
      _sum: { vendorEarning: true },
    }),
  ]);
  const totalEarned = earned._sum.vendorEarning ?? 0;
  const totalPaid = paid._sum.amount ?? 0;
  return {
    deliveredOrders: earned._count,
    grossSales: earned._sum.subtotal ?? 0,
    commission: earned._sum.commissionAmount ?? 0,
    platformCharges: earned._sum.platformCharge ?? 0,
    totalEarned,
    totalPaid,
    balance: totalEarned - totalPaid,
    upcoming: pending._sum.vendorEarning ?? 0,
  };
}

export async function allVendorBalances() {
  const vendors = await db.vendor.findMany({
    where: { status: { in: ["APPROVED", "SUSPENDED"] } },
    select: { id: true, kitchenName: true, cookName: true, phone: true, status: true },
    orderBy: { kitchenName: "asc" },
  });
  const [earned, paid] = await Promise.all([
    db.vendorOrder.groupBy({ by: ["vendorId"], where: { status: "DELIVERED" }, _sum: { vendorEarning: true } }),
    db.payout.groupBy({ by: ["vendorId"], _sum: { amount: true }, _max: { paidAt: true } }),
  ]);
  const e = new Map(earned.map((r) => [r.vendorId, r._sum.vendorEarning ?? 0]));
  const p = new Map(paid.map((r) => [r.vendorId, { amount: r._sum.amount ?? 0, last: r._max.paidAt }]));
  return vendors.map((v) => {
    const totalEarned = e.get(v.id) ?? 0;
    const payout = p.get(v.id);
    return { ...v, totalEarned, totalPaid: payout?.amount ?? 0, balance: totalEarned - (payout?.amount ?? 0), lastPayout: payout?.last ?? null };
  });
}

export const payoutSchema = z.object({
  vendorId: z.string().min(1),
  amount: z.number().int().positive("Enter an amount."),
  method: z.string().trim().min(1, "Enter how it was paid.").max(60),
  reference: z.string().trim().max(120).optional(),
  note: z.string().trim().max(300).optional(),
});

export async function recordPayout(adminId: string, raw: unknown) {
  const input = payoutSchema.parse(raw);
  const balance = await vendorBalance(input.vendorId);
  if (input.amount > balance.balance) throw new AppError("That is more than the vendor's balance.");
  const payout = await db.payout.create({ data: { ...input, recordedById: adminId }, include: { vendor: { select: { userId: true } } } });
  await inbox.push([payout.vendor.userId], { kind: "payout", title: `You were paid ${formatMoney(payout.amount)}`, body: "Recorded by foodli. See your earnings for details.", url: "/vendor/earnings" });
  live.changed([payout.vendor.userId], ["payouts"], { admins: true });
  return payout;
}
