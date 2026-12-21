import { FoodIcon } from "@/components/ui/icons";
import { ArrowRight, Clock, PoundSterling, UtensilsCrossed } from "lucide-react";
import Link from "next/link";
import { StarIcon } from "@/components/icons/brand-icons";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import type { VendorCard } from "@/server/services/catalog";
import { posterDisplay } from "./poster/fonts";

export function noticeLabel(mins: number) {
  if (mins <= 0) return "Ready to order";
  if (mins < 60) return `Ready in ${mins} min`;
  const h = Math.round((mins / 60) * 10) / 10;
  return `Order ${h} hr${h === 1 ? "" : "s"} ahead`;
}

export function KitchenCard({ kitchen: k, featured }: { kitchen: VendorCard; featured?: boolean }) {
  const tags = [
    k.cuisines.length > 0 && { Icon: UtensilsCrossed, label: k.cuisines.slice(0, 2).join(" · ") },
    { Icon: Clock, label: noticeLabel(k.minNoticeMins) },
    k.priceFrom != null && { Icon: PoundSterling, label: `From ${formatMoney(k.priceFrom)}` },
  ].filter((t): t is { Icon: typeof Clock; label: string } => Boolean(t));

  return (
    <Link
      href={`/kitchens/${k.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] bg-white p-2.5 shadow-[0_14px_34px_-22px_rgba(127,16,32,0.45)] ring-1 ring-line transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_26px_44px_-22px_rgba(127,16,32,0.5)] hover:ring-brand/25"
    >
      <div className="relative grid h-48 place-items-center overflow-hidden rounded-[1.35rem] bg-gradient-to-br from-peach-soft via-cream to-sun-soft">
        {k.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN images with their own transforms
          <img src={k.coverImage} alt="" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <>
            {/* Confetti dots and a plate with the kitchen's main dish. */}
            <span aria-hidden className="absolute inset-0 bg-[radial-gradient(circle,rgb(214_29_46/0.12)_1.5px,transparent_1.5px)] bg-[size:22px_22px]" />
            <span className="relative grid size-28 place-items-center rounded-full bg-white shadow-[0_16px_26px_-12px_rgba(127,16,32,0.4)] transition duration-500 group-hover:-translate-y-1 group-hover:rotate-[14deg]">
              <span aria-hidden className="absolute inset-[12%] rounded-full border border-line bg-cream-soft" />
              <FoodIcon name={k.icon} className="relative size-12 text-brand" strokeWidth={1.5} />
            </span>
          </>
        )}

        {featured && (
          <span
            className={cn(
              "absolute left-3 top-3 -rotate-6 rounded-full border-2 border-white bg-[#ffd23f] px-3 pb-0.5 pt-1 text-sm uppercase tracking-wide text-brand shadow-md transition group-hover:rotate-0",
              posterDisplay.className,
            )}
          >
            Featured
          </span>
        )}
        {!k.isOpen && (
          <span className="absolute right-3 top-3 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white">Closed now</span>
        )}

        {k.dishPhotos.length > 0 && (
          <ul aria-label="Dishes" className="absolute bottom-3 right-3 flex -space-x-3">
            {k.dishPhotos.map((d) => (
              <li key={d.url} className="size-12 overflow-hidden rounded-full border-[3px] border-white bg-cream shadow-md transition group-hover:-translate-y-0.5">
                {/* eslint-disable-next-line @next/next/no-img-element -- CDN images with their own transforms */}
                <img src={d.url} alt={d.name} className="size-full object-cover" />
              </li>
            ))}
          </ul>
        )}

        {k.ratingCount > 0 ? (
          <span className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-sm font-semibold text-ink shadow-sm">
            <StarIcon className="size-4 fill-amber-500" />
            {k.ratingAvg.toFixed(1)}
            <span className="font-normal text-muted">({k.ratingCount})</span>
          </span>
        ) : (
          <span className="absolute bottom-3 left-3 rounded-full bg-lime px-2.5 py-1 text-xs font-semibold text-lime-deep shadow-sm">New kitchen</span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-3 pb-2 pt-4">
        <h3 className="truncate font-display text-xl font-bold text-ink transition group-hover:text-brand">{k.kitchenName}</h3>
        <p className="truncate text-sm text-muted">
          by {k.cookName} · {k.area ? `${k.area}, ` : ""}
          {k.cityName}
        </p>
        <ul className="mb-5 mt-4 flex flex-wrap gap-2 text-xs font-medium text-ink/80">
          {tags.map(({ Icon, label }) => (
            <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-cream px-2.5 py-1">
              <Icon aria-hidden className="size-3.5 text-brand" />
              {label}
            </li>
          ))}
        </ul>
        <span className="mt-auto flex items-center justify-between border-t border-dashed border-line pt-4 text-sm font-semibold text-brand">
          View kitchen
          <span className="grid size-8 place-items-center rounded-full bg-brand-soft transition group-hover:translate-x-0.5 group-hover:bg-brand group-hover:text-white">
            <ArrowRight aria-hidden className="size-4" />
          </span>
        </span>
      </div>
    </Link>
  );
}

export function KitchenGridSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="mt-8 grid gap-6 md:grid-cols-3">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-96 animate-pulse rounded-[1.75rem] bg-cream-soft" />
      ))}
    </div>
  );
}
