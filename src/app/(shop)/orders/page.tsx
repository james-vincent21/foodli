import { ShoppingBag, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { EmptyState, Money, Skeleton, StatusBadge } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { formatDateTime } from "@/lib/time";
import { requireUser } from "@/server/auth";
import { listCustomerOrders, overallStatus } from "@/server/services/orders";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function OrdersPage() {
  return (
    <Container className="max-w-3xl py-10">
      <h1 className="mb-6 font-display text-3xl font-semibold tracking-tight">My orders</h1>
      <Suspense fallback={<Skeleton className="h-64" />}>
        <Orders />
      </Suspense>
    </Container>
  );
}

async function Orders() {
  await connection();
  const user = await requireUser("/orders");
  const orders = await listCustomerOrders(user.id);
  if (orders.length === 0) {
    return (
      <EmptyState title="No orders yet" icon={ShoppingBag}>
        <ButtonLink href="/search" className="mt-4">Find something tasty</ButtonLink>
      </EmptyState>
    );
  }
  return (
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id}>
          <Link href={`/orders/${o.code}`} className="card flex flex-wrap items-center justify-between gap-4 p-5 transition hover:border-brand/40">
            <div>
              <p className="font-semibold">{o.parts.map((p) => p.vendor.kitchenName).join(" + ")}</p>
              <p className="text-sm text-muted">
                {o.code} · {formatDateTime(o.placedAt ?? o.createdAt)} · {o.parts.reduce((s, p) => s + p.items.reduce((a, i) => a + i.quantity, 0), 0)} items
              </p>
            </div>
            <div className="flex items-center gap-3">
              {o.parts.some((p) => p.status === "DELIVERED" && !p.review) && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                  <Star aria-hidden className="size-3.5 fill-amber-400 text-amber-500" /> Rate your food
                </span>
              )}
              <StatusBadge status={overallStatus(o.parts)} />
              <span className="font-semibold"><Money value={o.total} currency={o.currency} /></span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}
