import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Pill, Stars } from "@/components/ui/bits";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/time";
import { hideReviewAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Reviews" };

export default async function AdminReviewsPage({ searchParams }: PageProps<"/admin/reviews">) {
  await requireAdmin();
  const { show } = await searchParams;
  const hiddenOnly = show === "hidden";
  const reviews = await db.review.findMany({
    where: hiddenOnly ? { hidden: true } : {},
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { customer: { select: { name: true } }, vendor: { select: { kitchenName: true } }, vendorOrder: { select: { order: { select: { code: true } } } } },
  });
  return (
    <>
      <PageHeader title="Reviews" description="Hide a review that breaks the rules. Hidden reviews disappear from the kitchen page and don't count in its rating." />
      <div className="mb-4 flex gap-2">
        {[["", "All"], ["hidden", "Hidden"]].map(([k, l]) => (
          <Link key={k} href={k ? `/admin/reviews?show=${k}` : "/admin/reviews"} className={cn("rounded-full px-4 py-1.5 text-sm font-semibold", (k === "hidden") === hiddenOnly ? "bg-ink text-white" : "bg-white text-muted ring-1 ring-line")}>{l}</Link>
        ))}
      </div>
      <ul className="grid gap-3 lg:grid-cols-2">
        {reviews.map((r) => (
          <li key={r.id} className={cn("card p-5", r.hidden && "opacity-60")}>
            <div className="flex items-center justify-between gap-2">
              <Stars value={r.rating} />
              {r.hidden && <Pill tone="zinc">hidden</Pill>}
            </div>
            <p className="mt-2 text-sm">{r.comment || <span className="text-muted">No comment</span>}</p>
            <p className="mt-2 text-xs text-muted">{r.customer.name} → {r.vendor.kitchenName} · {r.vendorOrder.order.code} · {formatDate(r.createdAt)}</p>
            <div className="mt-3">
              <ActionButton variant="ghost" action={hideReviewAction.bind(null, r.id, !r.hidden)}>{r.hidden ? "Show again" : "Hide review"}</ActionButton>
            </div>
          </li>
        ))}
        {reviews.length === 0 && <li className="text-sm text-muted">No reviews.</li>}
      </ul>
    </>
  );
}
