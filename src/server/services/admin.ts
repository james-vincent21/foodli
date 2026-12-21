import "server-only";
import { localDateKey, parseLocalDateTime } from "@/lib/time";
import { db } from "@/server/db";

export async function dashboardStats() {
  // Midnight today in the shop's timezone (London, so it follows summer time).
  const since = parseLocalDateTime(`${localDateKey(new Date())}T00:00`)!;
  const placedToday = { placedAt: { gte: since } };

  const [ordersToday, partsToday, delivered, pendingVendors, pendingRefunds, liveParts, recent] = await Promise.all([
    db.order.count({ where: placedToday }),
    db.vendorOrder.aggregate({
      where: { order: placedToday, status: { notIn: ["REJECTED", "CANCELLED", "AWAITING_PAYMENT"] } },
      _sum: { subtotal: true, commissionAmount: true, platformCharge: true },
    }),
    db.vendorOrder.aggregate({
      where: { status: "DELIVERED" },
      _sum: { commissionAmount: true, platformCharge: true, subtotal: true },
    }),
    db.vendor.count({ where: { status: "PENDING" } }),
    db.vendorOrder.count({ where: { refundStatus: "PENDING" } }),
    db.vendorOrder.groupBy({
      by: ["status"],
      where: { status: { in: ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] } },
      _count: true,
    }),
    db.order.findMany({
      where: { placedAt: { not: null } },
      orderBy: { placedAt: "desc" },
      take: 8,
      include: { customer: { select: { name: true } }, parts: { select: { status: true } } },
    }),
  ]);

  const deliveryFeesToday = await db.order.aggregate({ where: placedToday, _sum: { deliveryFee: true } });

  return {
    ordersToday,
    revenueToday: (partsToday._sum.subtotal ?? 0) + (deliveryFeesToday._sum.deliveryFee ?? 0),
    commissionToday: (partsToday._sum.commissionAmount ?? 0) + (partsToday._sum.platformCharge ?? 0),
    commissionAllTime: (delivered._sum.commissionAmount ?? 0) + (delivered._sum.platformCharge ?? 0),
    pendingVendors,
    pendingRefunds,
    live: Object.fromEntries(liveParts.map((r) => [r.status, r._count])) as Record<string, number>,
    recent,
  };
}
