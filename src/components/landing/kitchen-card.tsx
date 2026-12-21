import { FoodIcon } from "@/components/ui/icons";
import Link from "next/link";
import { StarIcon } from "@/components/icons/brand-icons";
import { formatMoney } from "@/lib/money";
import type { VendorCard } from "@/server/services/catalog";

export function noticeLabel(mins: number) {
  if (mins <= 0) return "Ready to order";
  if (mins < 60) return `Ready in ${mins} min`;
  const h = Math.round((mins / 60) * 10) / 10;
  return `Order ${h} hr${h === 1 ? "" : "s"} ahead`;
}

export function KitchenCard({ kitchen: k, featured }: { kitchen: VendorCard; featured?: boolean }) {
  return (
    <Link
      href={`/kitchens/${k.slug}`}
      className="group block overflow-hidden rounded-3xl border border-line bg-black text-white transition hover:-translate-y-1 hover:shadow-xl hover:shadow-red-900/5"
    >
      <div className="relative grid h-48 place-items-center overflow-hidden bg-gradient-to-br from-peach-soft via-cream to-cream-soft text-7xl">
        {k.coverImage ? (
          // eslint-disable-next-line @next/next/no-img-element -- CDN images with their own transforms
          <img src={k.coverImage} alt="" className="absolute inset-0 size-full object-cover transition group-hover:scale-105" />
        ) : (
          <span className="grid size-24 place-items-center rounded-full bg-white/70 text-brand transition group-hover:scale-110">
            <FoodIcon name={k.icon} className="size-12" strokeWidth={1.5} />
          </span>
        )}
        {featured && (
          <span className="absolute left-4 top-4 rounded-full bg-flame px-2.5 py-1 text-xs font-semibold text-white">Featured</span>
        )}
        {!k.isOpen && (
          <span className="absolute right-4 top-4 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white">Closed now</span>
        )}
      </div>
      <div className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl font-semibold">{k.kitchenName}</h3>
            <p className="truncate text-sm text-white/65">
              by {k.cookName} · {k.area ? `${k.area}, ` : ""}
              {k.cityName}
            </p>
          </div>
          {k.ratingCount > 0 ? (
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold">
              <StarIcon className="size-4 fill-amber-500" />
              {k.ratingAvg.toFixed(1)}
              <span className="font-normal text-white/65">({k.ratingCount})</span>
            </span>
          ) : (
            <span className="shrink-0 rounded-full bg-lime px-2 py-0.5 text-xs font-semibold text-lime-deep">New</span>
          )}
        </div>
        <ul className="mt-4 flex flex-wrap gap-2 text-xs font-medium">
          {[k.cuisines.slice(0, 2).join(" · "), noticeLabel(k.minNoticeMins), k.priceFrom != null ? `From ${formatMoney(k.priceFrom)}` : null]
            .filter(Boolean)
            .map((tag) => (
              <li key={tag} className="rounded-full bg-white/10 px-2.5 py-1 text-white">
                {tag}
              </li>
            ))}
        </ul>
      </div>
    </Link>
  );
}

export function KitchenGridSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="mt-8 grid gap-6 md:grid-cols-3">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="h-80 animate-pulse rounded-3xl bg-cream-soft" />
      ))}
    </div>
  );
}
