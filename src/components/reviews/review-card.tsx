import { BadgeCheck } from "lucide-react";
import { UserAvatar } from "@/components/auth/user-avatar";
import { Stars } from "@/components/ui/bits";
import { formatDate } from "@/lib/time";
import type { PublicReview } from "@/server/services/reviews";

/** One public review. Every review comes from a delivered order, so it is marked verified. */
export function ReviewCard({ r, kitchen }: { r: PublicReview; kitchen?: { slug: string; kitchenName: string } }) {
  return (
    <article className="card flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <UserAvatar name={r.author} image={r.authorImage} className="size-10" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{r.author}</p>
            <p className="flex items-center gap-1 text-xs text-lime-deep">
              <BadgeCheck aria-hidden className="size-3.5" /> Verified order
            </p>
          </div>
        </div>
        <div className="shrink-0 text-right">
          <Stars value={r.rating} className="text-sm" />
          <p className="mt-0.5 text-xs text-muted">
            {formatDate(r.createdAt)}
            {r.edited && " · edited"}
          </p>
        </div>
      </div>
      {r.comment && <p className="mt-3 flex-1 text-sm leading-relaxed">{r.comment}</p>}
      {(r.dishes.length > 0 || kitchen) && (
        <p className="mt-3 text-xs text-muted">
          {kitchen && (
            <>
              <a href={`/kitchens/${kitchen.slug}`} className="font-semibold text-brand hover:underline">{kitchen.kitchenName}</a>
              {r.dishes.length > 0 && " · "}
            </>
          )}
          {r.dishes.length > 0 && <>Ordered {r.dishes.slice(0, 3).join(", ")}{r.dishes.length > 3 ? ` +${r.dishes.length - 3}` : ""}</>}
        </p>
      )}
    </article>
  );
}
