import Link from "next/link";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { Money, PageHeader, Stat, StatusBadge } from "@/components/ui/bits";
import { STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/time";
import { requireAdmin } from "@/server/context";
import { dashboardStats } from "@/server/services/admin";
import { overallStatus } from "@/server/services/orders";

export default async function AdminHome() {
  await requireAdmin();
  const s = await dashboardStats();
  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader title="Dashboard" description="Today at a glance. Refreshes every 30 seconds." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Orders today" value={s.ordersToday} />
        <Stat label="Revenue today" value={<Money value={s.revenueToday} />} hint="Food and delivery fees" />
        <Stat label="Commission today" value={<Money value={s.commissionToday} />} hint={<>All delivered: <Money value={s.commissionAllTime} /></>} tone="brand" />
        <Stat
          label="Kitchens awaiting approval"
          value={s.pendingVendors}
          hint={s.pendingVendors ? <Link href="/admin/vendors?status=PENDING" className="font-semibold text-brand">Review now →</Link> : "All caught up"}
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_300px]">
        <section className="card p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Latest orders</h2>
            <Link href="/admin/orders" className="text-sm font-semibold text-brand">All orders →</Link>
          </div>
          <ul className="mt-3 divide-y divide-line text-sm">
            {s.recent.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.code}`} className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-brand">
                  <span><span className="font-semibold">{o.code}</span> · {o.customer.name} · {o.zoneName}<span className="block text-xs text-muted">{formatDateTime(o.placedAt!)}</span></span>
                  <span className="flex items-center gap-3"><Money value={o.total} /><StatusBadge status={overallStatus(o.parts)} /></span>
                </Link>
              </li>
            ))}
            {s.recent.length === 0 && <li className="py-3 text-muted">No orders yet.</li>}
          </ul>
        </section>
        <section className="card h-fit p-5">
          <h2 className="font-display text-lg font-semibold">Live right now</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {(["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"] as const).map((st) => (
              <li key={st}>
                <Link href={`/admin/orders?status=${st}`} className="flex justify-between rounded-lg px-2 py-1 hover:bg-brand-soft">
                  <span>{STATUS_LABEL[st]}</span><span className="font-semibold">{s.live[st] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
          {s.pendingRefunds > 0 && (
            <Link href="/admin/orders?refund=pending" className="mt-4 block rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
              {s.pendingRefunds} refund{s.pendingRefunds > 1 ? "s" : ""} to process →
            </Link>
          )}
        </section>
      </div>
    </>
  );
}
