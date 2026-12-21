"use client";

import { Pencil, Star } from "lucide-react";
import { useState } from "react";
import { Stars } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { cn } from "@/lib/cn";
import { reviewAction } from "@/server/actions/customer";

const LABELS = ["", "Poor", "Not great", "Okay", "Good", "Excellent"];

type Existing = { rating: number; comment: string };

/** Rate a delivered part. With an existing review it shows that, with an Edit button. */
export function ReviewForm({ partId, kitchen, existing }: { partId: string; kitchen: string; existing?: Existing | null }) {
  const [editing, setEditing] = useState(!existing);

  if (existing && !editing) {
    return (
      <div className="mt-4 rounded-xl bg-cream-soft p-4">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            Your review <Stars value={existing.rating} />
          </p>
          <button type="button" onClick={() => setEditing(true)} className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
            <Pencil aria-hidden className="size-3.5" /> Edit
          </button>
        </div>
        {existing.comment && <p className="mt-2 text-sm text-muted">{existing.comment}</p>}
      </div>
    );
  }
  return <RatingForm partId={partId} kitchen={kitchen} existing={existing} onDone={existing ? () => setEditing(false) : undefined} />;
}

function RatingForm({ partId, kitchen, existing, onDone }: { partId: string; kitchen: string; existing?: Existing | null; onDone?: () => void }) {
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;
  return (
    <ActionForm action={reviewAction} onSuccess={onDone} className="mt-4 rounded-xl bg-cream-soft p-4">
      <input type="hidden" name="partId" value={partId} />
      <input type="hidden" name="rating" value={rating} />
      <p className="text-sm font-semibold">{existing ? "Edit your review" : `How was the food from ${kitchen}?`}</p>
      <div className="mt-2 flex items-center gap-3">
        <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} star${n > 1 ? "s" : ""}: ${LABELS[n]}`}
              onClick={() => setRating(n)}
              onMouseEnter={() => setHover(n)}
              className="rounded-md p-0.5 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-brand"
            >
              <Star aria-hidden className={cn("size-8 transition", n <= shown ? "fill-amber-400 text-amber-400" : "fill-transparent text-zinc-300")} strokeWidth={1.5} />
            </button>
          ))}
        </div>
        <span className="text-sm font-medium text-muted" aria-live="polite">{LABELS[shown]}</span>
      </div>
      <textarea name="comment" rows={3} maxLength={1000} defaultValue={existing?.comment} placeholder="What did you order, and how was it? (optional)" className="field mt-3" />
      <p className="mt-1 text-xs text-muted">Your review is public, shown with your first name and initial.</p>
      <div className="mt-3 flex gap-2">
        <SubmitButton size="sm" pendingText="Sending…">{existing ? "Save review" : "Post review"}</SubmitButton>
        {onDone && <button type="button" onClick={onDone} className="px-3 text-sm text-muted hover:text-ink">Cancel</button>}
      </div>
    </ActionForm>
  );
}
