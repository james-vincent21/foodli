import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { RatingSummary } from "@/components/reviews/rating-summary";
import { ReviewCard } from "@/components/reviews/review-card";
import { Skeleton } from "@/components/ui/bits";
import { Container } from "@/components/ui/container";
import { db } from "@/server/db";
import { listVendorReviews, ratingBreakdown } from "@/server/services/reviews";

export async function generateMetadata({ params }: PageProps<"/kitchens/[slug]/reviews">): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const v = await db.vendor.findFirst({ where: { slug, status: "APPROVED" }, select: { kitchenName: true } });
  return { title: v ? `Reviews of ${v.kitchenName}` : "Kitchen not found" };
}

export default function KitchenReviewsPage({ params, searchParams }: PageProps<"/kitchens/[slug]/reviews">) {
  return (
    <Container className="max-w-4xl py-10">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <AllReviews params={params} searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function AllReviews({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  await connection();
  const v = await db.vendor.findFirst({ where: { slug, status: "APPROVED" }, select: { id: true, slug: true, kitchenName: true, ratingAvg: true, ratingCount: true } });
  if (!v) notFound();
  const page = Math.max(1, Number(sp.page) || 1);
  const [{ reviews, total, pages }, breakdown] = await Promise.all([listVendorReviews(v.id, page), ratingBreakdown(v.id)]);

  return (
    <>
      <Link href={`/kitchens/${v.slug}`} className="text-sm font-semibold text-brand hover:underline">← {v.kitchenName}</Link>
      <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">Reviews of {v.kitchenName}</h1>
      <p className="mt-1 text-sm text-muted">Every review is from a delivered order.</p>
      <div className="mt-6">
        <RatingSummary avg={v.ratingAvg} count={v.ratingCount} breakdown={breakdown} />
      </div>
      {total === 0 ? (
        <p className="mt-6 text-muted">No reviews yet.</p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id}><ReviewCard r={r} /></li>
          ))}
        </ul>
      )}
      {pages > 1 && (
        <nav aria-label="Review pages" className="mt-8 flex items-center justify-center gap-4 text-sm">
          {page > 1 ? <Link href={`?page=${page - 1}`} className="font-semibold text-brand hover:underline">← Newer</Link> : <span />}
          <span className="text-muted">Page {page} of {pages}</span>
          {page < pages ? <Link href={`?page=${page + 1}`} className="font-semibold text-brand hover:underline">Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}
