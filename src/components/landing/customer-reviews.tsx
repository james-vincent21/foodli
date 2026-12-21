import { connection } from "next/server";
import { Suspense } from "react";
import { ReviewCard } from "@/components/reviews/review-card";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { latestReviews } from "@/server/services/reviews";

/** Recent real reviews from delivered orders. Hidden until there are any. */
export function CustomerReviews() {
  return (
    <Suspense fallback={null}>
      <ReviewList />
    </Suspense>
  );
}

async function ReviewList() {
  await connection();
  const reviews = await latestReviews(6);
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className="scroll-mt-20 bg-cream-soft py-16">
      <Container>
        <SectionHeading eyebrow="Reviews" title="What customers say" />
        <p className="mt-2 text-muted">From real orders, after delivery.</p>
        <ul className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {reviews.map((r) => (
            <li key={r.id}><ReviewCard r={r} kitchen={r.kitchen} /></li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
