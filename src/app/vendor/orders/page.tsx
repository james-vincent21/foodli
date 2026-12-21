import { ReceiptText } from "lucide-react";
import { DeliveryChat } from "@/components/delivery/delivery-chat";
import type { Metadata } from "next";
import Link from "next/link";
import { DeliveryPill, RiderLine } from "@/components/delivery/delivery-bits";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { ActionButton } from "@/components/ui/action-button";
import { EmptyState, Money, PageHeader, Pill, StatusBadge } from "@/components/ui/bits";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/time";
import type { VendorOrderStatus } from "@/generated/prisma/enums";
import { vendorStatusAction } from "@/server/actions/vendor";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { vendorDeliverySelect } from "@/server/delivery/selects";
import { allowedNext } from "@/server/services/orders";

export const metadata: Metadata = { title: "Orders" };

const ACTIVE: VendorOrderStatus[] = ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY"];
const BUTTON: Partial<Record<VendorOrderStatus, string>> = {
  ACCEPTED: "Accept",
  PREPARING: "Start cooking",
  READY: "Mark ready for pickup",
};

export default async function VendorOrdersPage({ searchParams }: PageProps<"/vendor/orders">) {
  const { tab } = await searchParams;
  const past = tab === "past";
  const { vendor } = await getMyVendor();
  const parts = await db.vendorOrder.findMany({
    where: { vendorId: vendor!.id, status: past ? { in: ["DELIVERED", "REJECTED", "CANCELLED"] } : { in: ACTIVE } },
    orderBy: past ? { updatedAt: "desc" } : [{ readyBy: "asc" }],
    take: past ? 100 : undefined,
    include: {
      items: true,
      order: { select: { code: true, recipient: true, zoneName: true, scheduledFor: true, paymentMethod: true } },
      deliveries: { orderBy: { attempt: "desc" }, take: 1, select: vendorDeliverySelect },
    },
  });

  return (
    <>
      {!past && <AutoRefresh seconds={20} />}
      <PageHeader title="Orders" description="Accept new orders quickly: customers are waiting for your confirmation." />
      <div className="mb-5 flex gap-2">
        {[["", "Active"], ["past", "Past"]].map(([t, label]) => (
          <Link key={t} href={t ? `/vendor/orders?tab=${t}` : "/vendor/orders"} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", (t === "past") === past ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line")}>
            {label}
          </Link>
        ))}
      </div>

      {parts.length === 0 ? (
        <EmptyState title={past ? "No past orders yet" : "No active orders"} icon={ReceiptText}>
          {past ? null : "New orders appear here automatically, and we text you too."}
        </EmptyState>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {parts.map((p) => (
            <li key={p.id} className={cn("card p-5", p.status === "PENDING" && "ring-2 ring-amber-300")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-display text-lg font-semibold">{p.order.code}</p>
                  <p className="text-xs text-muted">
                    Placed {formatDateTime(p.createdAt)} · {p.order.zoneName} · {p.order.paymentMethod === "COD" ? "Cash on delivery" : "Paid by card"}
                  </p>
                </div>
                <StatusBadge status={p.status} />
              </div>
              {p.readyBy && !past && (
                <p className="mt-3">
                  <Pill tone={p.order.scheduledFor ? "neutral" : "amber"}>
                    {p.order.scheduledFor ? "Scheduled" : "ASAP"}: ready by {formatDateTime(p.readyBy)}
                  </Pill>
                </p>
              )}
              <ul className="mt-3 space-y-1 text-sm">
                {p.items.map((i) => <li key={i.id}><span className="font-semibold">{i.quantity}×</span> {i.name}</li>)}
              </ul>
              <dl className="mt-3 flex flex-wrap gap-x-4 text-xs text-muted">
                <div>Order <Money value={p.subtotal} /></div>
                <div>Commission −<Money value={p.commissionAmount} /></div>
                {p.platformCharge > 0 && <div>Platform −<Money value={p.platformCharge} /></div>}
                <div className="font-semibold text-ink">You earn <Money value={p.vendorEarning} /></div>
              </dl>
              {p.rejectReason && <p className="mt-2 text-sm text-muted">Reason: {p.rejectReason}</p>}
              {p.deliveries[0] && !past && <VendorCourier d={p.deliveries[0]} />}
              {p.deliveries[0]?.trackingCode && !past && ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"].includes(p.deliveries[0].status) && (
                <DeliveryChat deliveryId={p.deliveries[0].id} side="sender" />
              )}
              <div className="mt-4 flex flex-wrap gap-2">
                {allowedNext(p.status, "VENDOR").map((s) =>
                  s === "REJECTED" ? (
                    <ActionButton key={s} variant="ghost" prompt="Why can't you make this order? The customer will see your reason." action={vendorStatusAction.bind(null, p.id, "REJECTED")}>
                      Reject
                    </ActionButton>
                  ) : (
                    <ActionButton key={s} variant="primary" action={vendorStatusAction.bind(null, p.id, s)}>
                      {BUTTON[s] ?? s}
                    </ActionButton>
                  ),
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** Who is collecting the food: a Parcelo rider booked for this order. */
function VendorCourier({ d }: { d: Parameters<typeof RiderLine>[0]["d"] }) {
  if (d.status === "CANCELLED" || d.status === "FAILED") {
    return <p className="mt-3 rounded-xl bg-cream-soft p-3 text-sm text-muted">Foodli is arranging the delivery for this order.</p>;
  }
  return (
    <div className="mt-3 rounded-xl bg-cream-soft p-3">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">Parcelo pickup <DeliveryPill status={d.status} /></p>
      <div className="mt-1.5"><RiderLine d={d} /></div>
      {d.status === "ASSIGNED" && <p className="mt-1.5 text-xs text-muted">Hand the food only to this rider.</p>}
    </div>
  );
}
