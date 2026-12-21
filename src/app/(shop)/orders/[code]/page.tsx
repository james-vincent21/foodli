import { CustomerDelivery } from "@/components/delivery/delivery-bits";
import { DeliveryChat } from "@/components/delivery/delivery-chat";
import { PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AutoRefresh } from "@/components/orders/auto-refresh";
import { ReviewForm } from "@/components/orders/review-form";
import { ActionButton } from "@/components/ui/action-button";
import { Money, Pill, Skeleton, StatusBadge } from "@/components/ui/bits";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { PROGRESS, STATUS_LABEL } from "@/lib/order-status";
import { formatDateTime } from "@/lib/time";
import { cancelPartAction } from "@/server/actions/customer";
import { requireUser } from "@/server/auth";
import { allowedNext, getCustomerOrder, overallStatus } from "@/server/services/orders";

export const metadata: Metadata = { title: "Track your order", robots: { index: false } };

export default function OrderPage({ params, searchParams }: PageProps<"/orders/[code]">) {
  return (
    <Container className="max-w-3xl py-10">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Order params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Order({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ code }, sp] = await Promise.all([params, searchParams]);
  await connection();
  const user = await requireUser(`/orders/${code}`);
  const order = await getCustomerOrder(code, user.id);
  if (!order) notFound();
  const status = overallStatus(order.parts);
  const active = !["DELIVERED", "CANCELLED", "REJECTED"].includes(status);

  return (
    <>
      {active && <AutoRefresh />}
      {sp.placed && order.placedAt && (
        <div className="mb-6 rounded-2xl bg-flame p-5 text-white">
          <p className="flex items-center gap-2 font-display text-xl font-semibold"><PartyPopper aria-hidden className="size-6 text-brand" /> Thank you! Your order is placed</p>
          <p className="mt-1 text-sm text-white/90">Each kitchen will now confirm its part. We’ll text you at every step.</p>
        </div>
      )}
      {sp.placed && !order.placedAt && order.paymentStatus === "UNPAID" && (
        <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">We’re confirming your card payment. This page updates by itself.</p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Order {order.code}</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight">{STATUS_LABEL[status]}</h1>
          <p className="mt-1 text-sm text-muted">
            {order.scheduledFor ? `Scheduled for ${formatDateTime(order.scheduledFor)}` : "As soon as possible"} · {order.addressLine}, {order.zoneName}, {order.cityName}
          </p>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-semibold"><Money value={order.total} currency={order.currency} /></p>
          <p className="text-sm text-muted">
            {order.paymentMethod === "COD" ? "Cash on delivery" : "Card"} · {order.paymentStatus.replace("_", " ").toLowerCase()}
          </p>
        </div>
      </div>

      <div className="mt-8 space-y-5">
        {order.parts.map((part) => {
          const step = PROGRESS.indexOf(part.status as (typeof PROGRESS)[number]);
          const ended = part.status === "REJECTED" || part.status === "CANCELLED";
          return (
            <section key={part.id} className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Link href={`/kitchens/${part.vendor.slug}`} className="font-display text-lg font-semibold hover:text-brand">{part.vendor.kitchenName}</Link>
                <StatusBadge status={part.status} />
              </div>

              {!ended && part.status !== "AWAITING_PAYMENT" && (
                <ol className="mt-5 grid grid-cols-6 gap-1" aria-label="Progress">
                  {PROGRESS.map((s, i) => (
                    <li key={s} className="text-center">
                      <span className={cn("block h-1.5 rounded-full", i <= step ? "bg-flame" : "bg-zinc-200")} />
                      <span className={cn("mt-2 block text-[11px] leading-tight", i === step ? "font-semibold text-ink" : "text-muted")}>{STATUS_LABEL[s]}</span>
                    </li>
                  ))}
                </ol>
              )}
              {part.status === "REJECTED" && <p className="mt-3 text-sm text-brand-dark">The cook couldn’t take this part: {part.rejectReason}. The rest of your order continues.</p>}
              {part.refundStatus === "PENDING" && <p className="mt-2 text-sm"><Pill tone="amber">Refund of <Money value={part.refundAmount} /> pending</Pill></p>}
              {part.refundStatus === "REFUNDED" && <p className="mt-2 text-sm"><Pill tone="green">Refunded <Money value={part.refundAmount} /></Pill></p>}

              <ul className="mt-4 divide-y divide-line text-sm">
                {part.items.map((i) => (
                  <li key={i.id} className="flex justify-between py-2">
                    <span>{i.quantity}× {i.name}</span>
                    <Money value={i.unitPrice * i.quantity} />
                  </li>
                ))}
              </ul>

              {part.readyBy && !ended && part.status !== "DELIVERED" && (
                <p className="mt-2 text-xs text-muted">Kitchen aims to have it ready by {formatDateTime(part.readyBy)}.</p>
              )}
              {part.deliveries[0] && <CustomerDelivery d={part.deliveries[0]} />}
              {part.deliveries[0]?.trackingCode && ["ASSIGNED", "PICKED_UP", "IN_TRANSIT"].includes(part.deliveries[0].status) && (
                <DeliveryChat deliveryId={part.deliveries[0].id} side="customer" />
              )}
              {!part.deliveries[0] && part.deliveryUser && part.status === "OUT_FOR_DELIVERY" && (
                <p className="mt-2 text-sm">Your rider: <span className="font-semibold">{part.deliveryUser.name}</span>{part.deliveryUser.phoneNumber ? ` · ${part.deliveryUser.phoneNumber}` : ""}</p>
              )}

              <details className="mt-3 text-sm">
                <summary className="cursor-pointer text-muted">History</summary>
                <ol className="mt-2 space-y-1 border-l-2 border-line pl-4">
                  {part.events.map((e) => (
                    <li key={e.id}>
                      <span className="font-medium">{STATUS_LABEL[e.status]}</span> <span className="text-muted">· {formatDateTime(e.createdAt)}</span>
                    </li>
                  ))}
                </ol>
              </details>

              {allowedNext(part.status, "CUSTOMER").includes("CANCELLED") && (
                <div className="mt-4">
                  <ActionButton action={cancelPartAction.bind(null, part.id)} confirm={`Cancel the ${part.vendor.kitchenName} part of this order?`}>
                    Cancel this part
                  </ActionButton>
                </div>
              )}
              {part.status === "DELIVERED" && (
                <ReviewForm
                  partId={part.id}
                  kitchen={part.vendor.kitchenName}
                  existing={part.review ? { rating: part.review.rating, comment: part.review.comment } : null}
                />
              )}
            </section>
          );
        })}
      </div>

      <dl className="card mt-5 space-y-2 p-5 text-sm">
        <div className="flex justify-between"><dt>Items</dt><dd><Money value={order.itemsTotal} /></dd></div>
        <div className="flex justify-between"><dt>Delivery ({order.zoneName})</dt><dd><Money value={order.deliveryFee} /></dd></div>
        <div className="flex justify-between font-semibold"><dt>Total</dt><dd><Money value={order.total} currency={order.currency} /></dd></div>
      </dl>
    </>
  );
}
