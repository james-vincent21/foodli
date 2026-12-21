import { Bike, Phone } from "lucide-react";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { DeliveryNote } from "@/components/orders/delivery-note";
import { ActionButton } from "@/components/ui/action-button";
import { EmptyState, Money, PageHeader, Pill, StatusBadge } from "@/components/ui/bits";
import { formatDateTime } from "@/lib/time";
import { deliveryStatusAction } from "@/server/actions/delivery";
import { requireDelivery } from "@/server/context";
import { db } from "@/server/db";

export default async function DeliveryPage() {
  const user = await requireDelivery();
  const parts = await db.vendorOrder.findMany({
    where: {
      status: { in: ["PREPARING", "READY", "OUT_FOR_DELIVERY"] },
      ...(user.role === "ADMIN" ? {} : { OR: [{ deliveryUserId: null }, { deliveryUserId: user.id }] }),
    },
    orderBy: [{ readyBy: "asc" }],
    include: { items: true, vendor: { select: { kitchenName: true, phone: true, address: true } }, order: true, deliveryUser: { select: { name: true } } },
  });

  return (
    <>
      <AutoRefresh seconds={20} />
      <PageHeader title="Deliveries" description="Pick up from the kitchen, mark it out for delivery, then delivered. Collect cash for cash-on-delivery orders." />
      {parts.length === 0 ? <EmptyState title="Nothing to deliver right now" icon={Bike} /> : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {parts.map((p) => (
            <li key={p.id} className="card p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-semibold">{p.order.code}</p>
                  {p.readyBy && <p className="text-xs text-muted">Ready by {formatDateTime(p.readyBy)}</p>}
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-brand-soft p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Pick up</p>
                  <p className="font-semibold">{p.vendor.kitchenName}</p>
                  <p className="text-muted">{p.vendor.address}</p>
                  <a href={`tel:${p.vendor.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-brand"><Phone className="size-4" aria-hidden /> {p.vendor.phone}</a>
                </div>
                <div className="rounded-xl bg-zinc-100 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">Deliver to</p>
                  <p className="font-semibold">{p.order.recipient}</p>
                  <p className="text-muted">{p.order.addressLine}, {p.order.zoneName}</p>
                  {p.order.addressNotes && <p className="text-xs">“{p.order.addressNotes}”</p>}
                  <a href={`tel:${p.order.phone}`} className="inline-flex items-center gap-1.5 font-semibold text-brand"><Phone className="size-4" aria-hidden /> {p.order.phone}</a>
                </div>
              </div>
              <p className="mt-3 text-sm">{p.items.map((i) => `${i.quantity}× ${i.name}`).join(", ")}</p>
              <p className="mt-2">
                {p.order.paymentMethod === "COD" ? (
                  <Pill tone="amber">Cash on delivery: order total <Money value={p.order.total} /> incl. delivery (this kitchen <Money value={p.subtotal} />)</Pill>
                ) : (
                  <Pill tone="green">Paid by card</Pill>
                )}
                {p.deliveryUser && <span className="ml-2 text-xs text-muted">Rider: {p.deliveryUser.name}</span>}
              </p>
              <DeliveryNote partId={p.id} initial={p.deliveryNotes ?? ""} />
              <div className="mt-3 flex gap-2">
                {p.status === "READY" && <ActionButton variant="primary" action={deliveryStatusAction.bind(null, p.id, "OUT_FOR_DELIVERY")}>Picked up: out for delivery</ActionButton>}
                {p.status === "OUT_FOR_DELIVERY" && (
                  <ActionButton variant="primary" action={deliveryStatusAction.bind(null, p.id, "DELIVERED")} confirm={p.order.paymentMethod === "COD" ? "Delivered and cash collected?" : "Mark as delivered?"}>
                    Delivered
                  </ActionButton>
                )}
                {p.status === "PREPARING" && <span className="text-sm text-muted">Still cooking. Wait for “ready”.</span>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
