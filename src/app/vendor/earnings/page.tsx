import { Banknote } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, Money, PageHeader, Stat } from "@/components/ui/bits";
import { formatDate, formatDateTime } from "@/lib/time";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { vendorBalance } from "@/server/services/payouts";

export const metadata: Metadata = { title: "Earnings" };

export default async function VendorEarningsPage() {
  const { vendor } = await getMyVendor();
  const id = vendor!.id;
  const [b, parts, payouts] = await Promise.all([
    vendorBalance(id),
    db.vendorOrder.findMany({ where: { vendorId: id, status: "DELIVERED" }, orderBy: { deliveredAt: "desc" }, take: 200, include: { order: { select: { code: true } } } }),
    db.payout.findMany({ where: { vendorId: id }, orderBy: { paidAt: "desc" } }),
  ]);

  return (
    <>
      <PageHeader title="Earnings" description="Each delivered order adds its amount after commission and platform charges to your balance. The foodli team pays out your balance and records it here." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Balance to be paid" value={<Money value={b.balance} />} tone="brand" />
        <Stat label="Total earned" value={<Money value={b.totalEarned} />} hint={`from ${b.deliveredOrders} orders`} />
        <Stat label="Paid out" value={<Money value={b.totalPaid} />} />
        <Stat label="On the way" value={<Money value={b.upcoming} />} hint="Orders not yet delivered" />
      </div>
      <p className="mt-3 text-xs text-muted">
        Sales <Money value={b.grossSales} /> − commission <Money value={b.commission} /> − platform charges <Money value={b.platformCharges} /> = <Money value={b.totalEarned} />
      </p>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <section className="card overflow-x-auto p-5">
          <h2 className="font-display text-lg font-semibold">Delivered orders</h2>
          {parts.length === 0 ? <p className="mt-3 text-sm text-muted">No delivered orders yet.</p> : (
            <table className="rtable mt-3 w-full min-w-[520px] text-sm">
              <thead className="text-left text-xs uppercase tracking-wider text-muted">
                <tr><th className="py-2">Order</th><th>Delivered</th><th className="text-right">Amount</th><th className="text-right">Commission</th><th className="text-right">Platform</th><th className="text-right">You earn</th></tr>
              </thead>
              <tbody className="divide-y divide-line">
                {parts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 font-medium">{p.order.code}</td>
                    <td data-label="Delivered" className="text-muted">{p.deliveredAt ? formatDateTime(p.deliveredAt) : "–"}</td>
                    <td data-label="Amount" className="text-right"><Money value={p.subtotal} /></td>
                    <td data-label="Commission" className="text-right text-muted">−<Money value={p.commissionAmount} /> <span className="text-xs">({p.commissionRate}%)</span></td>
                    <td data-label="Platform" className="text-right text-muted">−<Money value={p.platformCharge} /></td>
                    <td data-label="You earn" className="text-right font-semibold"><Money value={p.vendorEarning} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card h-fit p-5">
          <h2 className="font-display text-lg font-semibold">Payouts received</h2>
          {payouts.length === 0 ? <div className="mt-3"><EmptyState title="No payouts yet" icon={Banknote} /></div> : (
            <ul className="mt-3 divide-y divide-line text-sm">
              {payouts.map((p) => (
                <li key={p.id} className="py-2.5">
                  <div className="flex justify-between font-semibold"><span>{formatDate(p.paidAt)}</span><Money value={p.amount} /></div>
                  <p className="text-xs text-muted">{p.method}{p.reference ? ` · ${p.reference}` : ""}{p.note ? ` · ${p.note}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
