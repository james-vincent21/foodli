import { Star } from "lucide-react";
import { Stars } from "@/components/ui/bits";

/** Average, stars and a bar for each star level. */
export function RatingSummary({ avg, count, breakdown }: { avg: number; count: number; breakdown: { stars: number; count: number }[] }) {
  const total = breakdown.reduce((s, b) => s + b.count, 0);
  return (
    <div className="card grid gap-6 p-6 sm:grid-cols-[auto_1fr] sm:items-center">
      <div className="text-center sm:pr-6">
        <p className="font-display text-5xl font-bold">{count ? avg.toFixed(1) : "–"}</p>
        <Stars value={avg} className="mt-1 text-lg" />
        <p className="mt-1 text-sm text-muted">{count} {count === 1 ? "review" : "reviews"}</p>
      </div>
      <ul className="space-y-1.5">
        {breakdown.map((b) => {
          const pct = total ? Math.round((b.count / total) * 100) : 0;
          return (
            <li key={b.stars} className="flex items-center gap-3 text-sm">
              <span className="flex w-8 shrink-0 items-center gap-0.5 font-medium">
                {b.stars} <Star aria-hidden className="size-3.5 fill-amber-400 text-amber-400" />
              </span>
              <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-cream" role="img" aria-label={`${b.count} reviews with ${b.stars} stars`}>
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} />
              </span>
              <span className="w-8 shrink-0 text-right text-muted">{b.count}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
