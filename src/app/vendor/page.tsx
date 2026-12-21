import { Star } from "lucide-react";
import Link from "next/link";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { Money, PageHeader, Stat, StatusBadge } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { OpenToggle } from "@/components/vendor/open-toggle";
import { formatDateTime } from "@/lib/time";
import { availabilityAction } from "@/server/actions/vendor";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { vendorBalance } from "@/server/services/payouts";

export default async function VendorHome() {
  const { vendor } = await getMyVendor();
  const v = vendor!;
  const [balance, counts, recent, menuCount] = await Promise.all([
    vendorBalance(v.id),
    db.vendorOrder.groupBy({ by: ["status"], where: { vendorId: v.id, status: { in: ["PENDING", "ACCEPTED", "PREPARING", "READY"] } }, _count: true }),
    db.vendorOrder.findMany({
      where: { vendorId: v.id, status: { not: "AWAITING_PAYMENT" } },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { order: { select: { code: true } }, items: true },
    }),
    db.menuItem.count({ where: { vendorId: v.id, archived: false } }),
  ]);
  const count = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader title={`Hello, ${v.cookName.split(" ")[0]}!`} description={v.kitchenName} actions={<OpenToggle isOpen={v.isOpen} />} />

      {menuCount === 0 && (
        <div className="mb-6 rounded-2xl bg-flame p-5 text-white">
          <p className="font-display text-lg font-semibold">Add your first dishes</p>
          <p className="text-sm text-white/90">Customers can order as soon as your menu has dishes. <Link href="/vendor/menu" className="font-semibold underline">Open the menu editor →</Link></p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="New orders" value={count("PENDING")} hint={count("PENDING") ? <Link href="/vendor/orders" className="font-semibold text-brand">Accept or reject →</Link> : "Nothing waiting"} />
        <Stat label="In the kitchen" value={count("ACCEPTED") + count("PREPARING")} hint={`${count("READY")} ready for pickup`} />
        <Stat label="Balance to be paid" value={<Money value={balance.balance} />} hint={`${balance.deliveredOrders} delivered orders`} tone="brand" />
        <Stat label="Rating" value={v.ratingCount ? <span className="inline-flex items-center gap-1.5">{v.ratingAvg.toFixed(1)} <Star aria-hidden className="size-5 fill-amber-400 text-amber-400" /></span> : "–"} hint={`${v.ratingCount} reviews`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Recent orders</h2>
            <Link href="/vendor/orders" className="text-sm font-semibold text-brand">All orders →</Link>
          </div>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No orders yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {recent.map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <span>
                    <span className="font-semibold">{p.order.code}</span> · {p.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}
                    <span className="block text-xs text-muted">{formatDateTime(p.createdAt)}</span>
                  </span>
                  <span className="flex items-center gap-3"><Money value={p.vendorEarning} /><StatusBadge status={p.status} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">Availability</h2>
          <p className="mt-1 text-sm text-muted">Minimum notice is how long you need between an order and food being ready.</p>
          <ActionForm action={availabilityAction} className="mt-4 space-y-3">
            <input type="hidden" name="isOpen" value={v.isOpen ? "true" : "false"} />
            <label className="block">
              <span className="label">Minimum notice (minutes)</span>
              <input name="minNoticeMins" type="number" min={0} max={2880} step={5} defaultValue={v.minNoticeMins} className="field" />
            </label>
            <SubmitButton size="sm">Save</SubmitButton>
          </ActionForm>
          <p className="mt-4 text-sm text-muted">Switch single dishes on or off and set daily portion limits in the <Link href="/vendor/menu" className="font-semibold text-brand">menu</Link>.</p>
        </section>
      </div>
    </>
  );
}
