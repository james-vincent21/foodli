import { Star } from "lucide-react";
import type { Metadata } from "next";
import { EmptyState, PageHeader, Stars } from "@/components/ui/bits";
import { formatDate } from "@/lib/time";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { shortName } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Reviews" };

export default async function VendorReviewsPage() {
  const { vendor } = await getMyVendor();
  const reviews = await db.review.findMany({
    where: { vendorId: vendor!.id, hidden: false },
    orderBy: { createdAt: "desc" },
    include: { customer: { select: { name: true } }, vendorOrder: { select: { order: { select: { code: true } } } } },
  });
  return (
    <>
      <PageHeader title="Reviews" description={vendor!.ratingCount ? `${vendor!.ratingAvg.toFixed(1)} out of 5 from ${vendor!.ratingCount} reviews` : "Customers can review after delivery."} />
      {reviews.length === 0 ? <EmptyState title="No reviews yet" icon={Star} /> : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id} className="card p-5">
              <div className="flex items-center justify-between"><Stars value={r.rating} /><span className="text-xs text-muted">{formatDate(r.createdAt)}</span></div>
              {r.comment && <p className="mt-2 text-sm">{r.comment}</p>}
              <p className="mt-2 text-xs text-muted">{shortName(r.customer.name)} · {r.vendorOrder.order.code}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
