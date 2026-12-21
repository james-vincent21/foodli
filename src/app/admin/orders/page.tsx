import { ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { EmptyState, Money, PageHeader, Pill, StatusBadge } from "@/components/ui/bits";
import type { Prisma } from "@/generated/prisma/client";
import type { VendorOrderStatus } from "@/generated/prisma/enums";
import { STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/time";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { overallStatus } from "@/server/services/orders";

export const metadata: Metadata = { title: "Orders" };
const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status) as VendorOrderStatus | "";
  const q = one(sp.q).trim();
  const partWhere: Prisma.VendorOrderWhereInput = {
    ...(status ? { status } : {}),
    ...(one(sp.vendor) ? { vendorId: one(sp.vendor) } : {}),
    ...(one(sp.refund) === "pending" ? { refundStatus: "PENDING" } : {}),
  };
  const filtered = Object.keys(partWhere).length > 0;
  const orders = await db.order.findMany({
    where: {
      placedAt: { not: null },
      ...(filtered ? { parts: { some: partWhere } } : {}),
      ...(q ? { OR: [{ code: { contains: q.toUpperCase() } }, { phone: { contains: q } }, { recipient: { contains: q, mode: "insensitive" } }] } : {}),
    },
    orderBy: { placedAt: "desc" },
    take: 150,
    include: { customer: { select: { name: true } }, parts: { include: { vendor: { select: { kitchenName: true } } } } },
  });

  return (
    <>
      <AutoRefresh seconds={30} />
      <PageHeader title="Orders" description="Every checkout, with each kitchen's part. Open an order to update it, add phone notes or refund." />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <label className="text-sm"><span className="label">Search</span><input name="q" defaultValue={q} placeholder="Code, phone or name" className="field h-10 w-56" /></label>
        <label className="text-sm"><span className="label">Part status</span>
          <select name="status" defaultValue={status} className="field h-10 w-48">
            <option value="">Any</option>
            {Object.entries(STATUS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </label>
        <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="refund" value="pending" defaultChecked={one(sp.refund) === "pending"} className="size-4 accent-brand" /> Refund pending</label>
        <button className="h-10 rounded-full bg-ink px-5 text-sm font-semibold text-white">Filter</button>
        {(q || filtered) && <Link href="/admin/orders" className="self-center text-sm text-muted">Clear</Link>}
      </form>
      {orders.length === 0 ? <EmptyState title="No orders match" icon={ReceiptText} /> : (
        <div className="card overflow-x-auto">
          <table className="rtable w-full min-w-[760px] text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-3">Order</th><th>Customer</th><th>Kitchens</th><th>Payment</th><th className="text-right">Total</th><th className="pr-3 text-right">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-line">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-brand-soft/40">
                  <td className="p-3"><Link href={`/admin/orders/${o.code}`} className="font-semibold text-brand hover:underline">{o.code}</Link><span className="block text-xs text-muted">{formatDateTime(o.placedAt!)}{o.scheduledFor ? " · scheduled" : ""}</span></td>
                  <td data-label="Customer">{o.recipient}<span className="block text-xs text-muted">{o.phone} · {o.zoneName}</span></td>
                  <td data-label="Kitchens" className="max-w-56">
                    {o.parts.map((p) => <span key={p.id} className="mr-1 inline-flex items-center gap-1 text-xs">{p.vendor.kitchenName} <StatusBadge status={p.status} className="px-1.5" />{p.refundStatus === "PENDING" && <Pill tone="amber">refund</Pill>}</span>)}
                  </td>
                  <td data-label="Payment" className="text-xs">{o.paymentMethod === "COD" ? "Cash" : "Card"} · {o.paymentStatus.toLowerCase().replace("_", " ")}</td>
                  <td data-label="Total" className="text-right font-semibold"><Money value={o.total} /></td>
                  <td data-label="Status" className="pr-3 text-right"><StatusBadge status={overallStatus(o.parts)} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
