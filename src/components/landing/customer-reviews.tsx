import { BadgeCheck, Quote } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { UserAvatar } from "@/components/auth/user-avatar";
import { Stars } from "@/components/ui/bits";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/time";
import { latestReviews, reviewSummary, type PublicReview } from "@/server/services/reviews";
import { posterDisplay } from "./poster/fonts";
import { PosterHeading } from "./poster/poster-heading";
import { ReviewSlider } from "./review-slider";

/** Recent real reviews from delivered orders. Hidden until there are any. */
export function CustomerReviews() {
  return (
    <Suspense fallback={null}>
      <ReviewList />
    </Suspense>
  );
}

/** Speech bubbles lean a little, in turn. */
const tilts = ["-rotate-1", "rotate-1", "rotate-[0.5deg]", "-rotate-[0.5deg]"];

async function ReviewList() {
  await connection();
  const [reviews, summary] = await Promise.all([latestReviews(8), reviewSummary()]);
  if (reviews.length === 0) return null;
  return (
    <section id="reviews" className="relative scroll-mt-20 overflow-hidden bg-white py-20 md:py-24">
      <Quote aria-hidden className="pointer-events-none absolute -right-10 top-10 size-72 rotate-180 text-brand/[0.04]" strokeWidth={1} />
      <Container className="relative">
        <PosterHeading eyebrow="From real orders" title="What customers say" />

        <div className="mt-12 grid gap-10 lg:grid-cols-[18rem_1fr] lg:items-start lg:gap-6">
          {/* Every number here comes from real reviews of delivered orders. */}
          <div className="pop-in-view rounded-[1.75rem] bg-brand p-7 text-white shadow-[0_20px_40px_-24px_rgba(127,16,32,0.6)] lg:sticky lg:top-24">
            <p className={cn("text-7xl leading-none", posterDisplay.className)}>{summary.average.toFixed(1)}</p>
            <Stars value={summary.average} className="mt-3 text-xl [&_svg:not(.fill-amber-400)]:fill-white/30 [&_svg:not(.fill-amber-400)]:text-white/30" />
            <p className="mt-3 text-sm font-medium text-white/90">
              Average from {summary.count} review{summary.count === 1 ? "" : "s"}
            </p>
            <p className="mt-5 flex items-start gap-2 border-t border-white/25 pt-5 text-sm leading-relaxed text-white/90">
              <BadgeCheck aria-hidden className="mt-0.5 size-4 shrink-0" />
              Only customers whose order was delivered can leave a review.
            </p>
          </div>

          <div className="pop-in-view min-w-0" style={{ "--i": 1 } as CSSProperties}>
            <ReviewSlider>
              {reviews.map((r, i) => (
                <ReviewBubble key={r.id} r={r} kitchen={r.kitchen} tilt={tilts[i % tilts.length]} />
              ))}
            </ReviewSlider>
          </div>
        </div>
      </Container>
    </section>
  );
}

/** A review as a speech bubble, with the reviewer underneath like the speaker. */
function ReviewBubble({ r, kitchen, tilt }: { r: PublicReview; kitchen: { slug: string; kitchenName: string }; tilt: string }) {
  return (
    <article className="flex h-full flex-col">
      <div className={cn("relative flex-1 rounded-[1.75rem] bg-cream p-6 pt-7 transition duration-300 hover:rotate-0", tilt)}>
        <Quote aria-hidden className="absolute -top-4 left-6 size-9 rounded-full bg-brand p-2 text-white shadow-md" />
        <Stars value={r.rating} className="text-base" />
        {r.comment && <p className="mt-3 font-display text-lg font-medium leading-snug text-ink">“{r.comment}”</p>}
        <p className="mt-4 text-xs text-muted">
          <Link href={`/kitchens/${kitchen.slug}`} className="font-semibold text-brand hover:underline">
            {kitchen.kitchenName}
          </Link>
          {r.dishes.length > 0 && (
            <>
              {" · "}Ordered {r.dishes.slice(0, 3).join(", ")}
              {r.dishes.length > 3 ? ` +${r.dishes.length - 3}` : ""}
            </>
          )}
        </p>
        {/* The bubble's tail. */}
        <span aria-hidden className="absolute -bottom-2.5 left-10 size-6 rotate-45 rounded-[4px] bg-cream" />
      </div>
      <div className="mt-5 flex items-center gap-3 pl-5">
        <UserAvatar name={r.author} image={r.authorImage} className="size-10 ring-4 ring-white" />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-ink">{r.author}</p>
          <p className="flex items-center gap-1 text-xs text-lime-deep">
            <BadgeCheck aria-hidden className="size-3.5" /> Verified order · <span className="text-muted">{formatDate(r.createdAt)}{r.edited && " · edited"}</span>
          </p>
        </div>
      </div>
    </article>
  );
}
