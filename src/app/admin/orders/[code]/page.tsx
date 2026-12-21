import { Phone } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminStatusForm } from "@/components/admin/status-form";
import { DeliveryActions } from "@/components/delivery/delivery-actions";
import { DeliveryPill, RiderLine } from "@/components/delivery/delivery-bits";
import { ActionButton } from "@/components/ui/action-button";
import { Money, PageHeader, Pill, StatusBadge } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/time";
import type { Delivery } from "@/generated/prisma/client";
import type { VendorOrderStatus } from "@/generated/prisma/enums";
import { bookDeliveryAction, deliveryNotesAdminAction, manualRefundAction, refundAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { parceloConfigured } from "@/server/delivery/parcelo";
import { LIVE_DELIVERY } from "@/server/services/delivery";
import { allowedNext, orderDetailInclude, overallStatus } from "@/server/services/orders";

export default async function AdminOrderPage({ params }: PageProps<"/admin/orders/[code]">) {
  await requireAdmin();
  const { code } = await params;
  const [order, riders, deliveries] = await Promise.all([
    db.order.findUnique({ where: { code }, include: orderDetailInclude }),
    db.user.findMany({ where: { role: { in: ["DELIVERY", "ADMIN"] }, banned: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.delivery.findMany({ where: { vendorOrder: { order: { code } } }, orderBy: { attempt: "desc" } }),
  ]);
  if (!order) notFound();
  const parcelo = parceloConfigured();

  return (
    <>
      <PageHeader
        title={`Order ${order.code}`}
        description={<>Placed {order.placedAt ? formatDateTime(order.placedAt) : "–"} · <StatusBadge status={overallStatus(order.parts)} /></>}
        actions={<Link href="/admin/orders" className="text-sm font-semibold text-brand">← All orders</Link>}
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-5">
          {order.parts.map((p) => (
            <section key={p.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link href={`/admin/vendors/${p.vendor.id}`} className="font-display text-lg font-semibold hover:text-brand">{p.vendor.kitchenName}</Link>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><Phone className="size-3.5 shrink-0" aria-hidden /> {p.vendor.phone} · {p.vendor.address}</p>
                  {p.readyBy && <p className="text-xs text-muted">Ready by {formatDateTime(p.readyBy)}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={p.status} />
                  {p.refundStatus === "PENDING" && <Pill tone="amber">Refund <Money value={p.refundAmount} /> pending</Pill>}
                  {p.refundStatus === "REFUNDED" && <Pill tone="green">Refunded <Money value={p.refundAmount} /></Pill>}
                  {p.cashCollected && <Pill tone="green">Cash collected</Pill>}
                </div>
              </div>

              <ul className="mt-3 divide-y divide-line text-sm">
                {p.items.map((i) => <li key={i.id} className="flex justify-between py-1.5"><span>{i.quantity}× {i.name}</span><Money value={i.unitPrice * i.quantity} /></li>)}
              </ul>
              <p className="mt-2 text-xs text-muted">
                Subtotal <Money value={p.subtotal} /> · commission <Money value={p.commissionAmount} /> ({p.commissionRate}%) · platform <Money value={p.platformCharge} /> · cook earns <Money value={p.vendorEarning} />
              </p>
              {p.rejectReason && <p className="mt-2 text-sm">Rejection reason: {p.rejectReason}</p>}

              {p.refundStatus === "PENDING" && (
                <div className="mt-4 flex flex-wrap gap-2 rounded-xl bg-amber-50 p-3">
                  {order.paymentMethod === "STRIPE" && <ActionButton variant="primary" action={refundAction.bind(null, p.id)} confirm={`Refund this part by card through Stripe?`}>Refund via Stripe</ActionButton>}
                  <ActionButton action={manualRefundAction.bind(null, p.id)} prompt="How was it refunded? (e.g. bank transfer, ref …)">Record manual refund</ActionButton>
                </div>
              )}

              <CourierPanel part={p} deliveries={deliveries.filter((d) => d.vendorOrderId === p.id)} connected={parcelo} />

              <div className="mt-4 border-t border-line pt-4">
                <AdminStatusForm partId={p.id} options={allowedNext(p.status, "ADMIN")} />
              </div>

              <ActionForm action={deliveryNotesAdminAction} className="mt-4 grid gap-2 sm:grid-cols-[1fr_200px_auto] sm:items-end">
                <input type="hidden" name="partId" value={p.id} />
                <label className="text-sm"><span className="label">Delivery notes (phone coordination)</span>
                  <textarea name="deliveryNotes" rows={2} defaultValue={p.deliveryNotes ?? ""} placeholder="Called cook at 7:10, pickup 7:40. Customer gate code 12." className="field" />
                </label>
                <label className="text-sm"><span className="label">Rider</span>
                  <select name="deliveryUserId" defaultValue={p.deliveryUser?.id ?? ""} className="field">
                    <option value="">Unassigned</option>
                    {riders.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </label>
                <SubmitButton size="sm" className="h-11">Save</SubmitButton>
              </ActionForm>

              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted">History ({p.events.length})</summary>
                <ol className="mt-2 space-y-1 border-l-2 border-line pl-4">
                  {p.events.map((e) => (
                    <li key={e.id}>
                      <span className="font-medium">{STATUS_LABEL[e.status]}</span> · <span className="text-muted">{formatDateTime(e.createdAt)}{e.actor ? ` · ${e.actor.name} (${e.actor.role.toLowerCase()})` : ""}</span>
                      {e.note && <span className="block text-xs">{e.note}</span>}
                    </li>
                  ))}
                </ol>
              </details>
            </section>
          ))}
        </div>

        <aside className="space-y-4">
          <section className="card p-5 text-sm">
            <h2 className="font-display text-lg font-semibold">Customer</h2>
            <p className="mt-2 font-medium">{order.recipient}</p>
            <p className="flex items-center gap-1.5"><Phone className="size-4" aria-hidden /> <a href={`tel:${order.phone}`} className="text-brand">{order.phone}</a></p>
            <p className="mt-2 text-muted">{order.addressLine}{order.addressPostcode ? `, ${order.addressPostcode}` : ""}, {order.zoneName}, {order.cityName}</p>
            {order.addressNotes && <p className="mt-1 text-muted">“{order.addressNotes}”</p>}
            <p className="mt-2 text-xs text-muted">Account: {order.customer.name} · {order.customer.phoneNumber ?? order.customer.email}</p>
          </section>
          <section className="card p-5 text-sm">
            <h2 className="font-display text-lg font-semibold">Payment</h2>
            <dl className="mt-2 space-y-1">
              <div className="flex justify-between"><dt>Method</dt><dd>{order.paymentMethod === "COD" ? "Cash on delivery" : "Card (Stripe)"}</dd></div>
              <div className="flex justify-between"><dt>Status</dt><dd>{order.paymentStatus.toLowerCase().replace("_", " ")}</dd></div>
              <div className="flex justify-between"><dt>Items</dt><dd><Money value={order.itemsTotal} /></dd></div>
              <div className="flex justify-between"><dt>Delivery</dt><dd><Money value={order.deliveryFee} /></dd></div>
              <div className="flex justify-between font-semibold"><dt>Total</dt><dd><Money value={order.total} currency={order.currency} /></dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted">{order.scheduledFor ? `Scheduled for ${formatDateTime(order.scheduledFor)}` : "As soon as possible"}</p>
          </section>
        </aside>
      </div>
    </>
  );
}

const BOOKABLE: VendorOrderStatus[] = ["ACCEPTED", "PREPARING", "READY"];

/** The Parcelo side of one kitchen's part: the current booking, its rider, and what staff can do. */
function CourierPanel({ part, deliveries, connected }: { part: { id: string; status: VendorOrderStatus }; deliveries: Delivery[]; connected: boolean }) {
  const current = deliveries[0];
  const canBook = connected && BOOKABLE.includes(part.status) && !deliveries.some((d) => LIVE_DELIVERY.includes(d.status));
  if (!current && !canBook) return null;
  return (
    <div className="mt-4 rounded-xl border border-line p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-semibold">
          Parcelo courier {current && <DeliveryPill status={current.status} test={current.test} />}
          {deliveries.length > 1 && <span className="text-xs font-normal text-muted">attempt {current.attempt}</span>}
        </p>
        {canBook && <ActionButton variant="primary" action={bookDeliveryAction.bind(null, part.id)}>{current ? "Book again" : "Book Parcelo rider"}</ActionButton>}
      </div>
      {current && (
        <>
          <div className="mt-2"><RiderLine d={current} showOtp /></div>
          <p className="mt-1 text-xs text-muted">
            {current.externalRef}
            {current.distanceKm != null && ` · ${current.distanceKm.toFixed(1)} km`}
            {current.chargePence != null && <> · Parcelo charge <Money value={current.chargePence} currency="GBP" /></>}
            {current.codPence > 0 && <> · rider collects <Money value={current.codPence} currency="GBP" /></>}
          </p>
          {current.error && <p className="mt-1 text-sm text-danger">{current.error}</p>}
          {current.cancelReason && current.status === "CANCELLED" && <p className="mt-1 text-sm text-muted">Cancelled: {current.cancelReason}</p>}
          <div className="mt-2"><DeliveryActions d={current} /></div>
        </>
      )}
    </div>
  );
}
