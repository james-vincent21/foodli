import { Star } from "lucide-react";
import { FoodIcon } from "@/components/ui/icons";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AddToCart } from "@/components/cart/add-to-cart";
import { noticeLabel } from "@/components/landing/kitchen-card";
import { Pill, Skeleton } from "@/components/ui/bits";
import { Container } from "@/components/ui/container";
import { formatMoney } from "@/lib/money";
import Link from "next/link";
import { RatingSummary } from "@/components/reviews/rating-summary";
import { ReviewCard } from "@/components/reviews/review-card";
import { getVendorPage, type VendorPage } from "@/server/services/catalog";
import { listVendorReviews, ratingBreakdown } from "@/server/services/reviews";

export async function generateMetadata({ params }: PageProps<"/kitchens/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const v = await getVendorPage(slug);
  if (!v) return { title: "Kitchen not found" };
  return {
    title: `${v.kitchenName}: home-cooked ${v.cuisines.map((c) => c.name).join(", ")} in ${v.cityName}`,
    description: v.bio || v.story.slice(0, 160),
    openGraph: v.coverImage ? { images: [v.coverImage] } : undefined,
  };
}

export default function KitchenPage({ params }: PageProps<"/kitchens/[slug]">) {
  return (
    <Suspense fallback={<Container className="py-10"><Skeleton className="h-72" /><Skeleton className="mt-6 h-96" /></Container>}>
      <Kitchen params={params} />
    </Suspense>
  );
}

async function Kitchen({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await connection();
  const v = await getVendorPage(slug);
  if (!v) notFound();

  return (
    <>
      <section className="relative overflow-hidden bg-brand-soft">
        {v.coverImage && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={v.coverImage} alt="" className="absolute inset-0 size-full object-cover opacity-25" />
        )}
        <Container className="relative py-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <div className="flex flex-wrap gap-2">
                {v.cuisines.map((c) => <Pill key={c.id}><FoodIcon name={c.icon} className="mr-1 size-3.5" /> {c.name}</Pill>)}
                {v.isOpen ? <Pill tone="green">Taking orders</Pill> : <Pill tone="zinc">Not taking orders now</Pill>}
              </div>
              <h1 className="mt-4 font-display text-4xl font-bold tracking-tight md:text-5xl">{v.kitchenName}</h1>
              <p className="mt-2 text-muted">
                by <span className="font-semibold text-ink">{v.cookName}</span> · {v.cityName}
              </p>
              {v.bio && <p className="mt-4 text-lg">{v.bio}</p>}
            </div>
            <dl className="grid grid-cols-3 gap-6 rounded-2xl bg-white/90 p-5 text-center shadow-sm">
              <div>
                <dt className="text-xs text-muted">Rating</dt>
                <dd className="flex items-center justify-center gap-1 font-display text-xl font-semibold">
                  {v.ratingCount ? <>{v.ratingAvg.toFixed(1)} <Star aria-hidden className="size-4 fill-amber-400 text-amber-400" /></> : "New"}
                </dd>
                <dd className="text-xs"><a href="#reviews" className="text-muted underline-offset-2 hover:text-brand hover:underline">{v.ratingCount} reviews</a></dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Notice</dt>
                <dd className="font-display text-xl font-semibold">{v.minNoticeMins} min</dd>
                <dd className="text-xs text-muted">{noticeLabel(v.minNoticeMins)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Delivers to</dt>
                <dd className="font-display text-xl font-semibold">{v.zones.length}</dd>
                <dd className="text-xs text-muted">zones</dd>
              </div>
            </dl>
          </div>
        </Container>
      </section>

      <Container className="grid gap-10 py-10 lg:grid-cols-[1fr_340px]">
        <div>
          <h2 className="font-display text-2xl font-semibold">Menu</h2>
          {!v.isOpen && (
            <p className="mt-3 rounded-xl bg-zinc-100 px-4 py-3 text-sm">This kitchen isn’t taking orders right now. You can still browse the menu.</p>
          )}
          {v.menu.length === 0 && <p className="mt-4 text-muted">The menu is being prepared. Check back soon.</p>}
          {v.menu.map((group) => (
            <section key={group.id} className="mt-8">
              <h3 className="font-display text-lg font-semibold">{group.name}</h3>
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white">
                {group.items.map((item) => (
                  <li key={item.id} className="flex gap-4 p-4">
                    {item.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image} alt={item.name} className="size-24 shrink-0 rounded-xl object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{item.name}</p>
                      {item.description && <p className="mt-1 text-sm text-muted">{item.description}</p>}
                      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                        <span className="font-semibold">{formatMoney(item.price)}</span>
                        {item.portionsLeft !== null && item.portionsLeft > 0 && item.portionsLeft <= 10 && (
                          <Pill tone="amber">Only {item.portionsLeft} left today</Pill>
                        )}
                        {!item.isAvailable && <Pill tone={item.portionsLeft === 0 ? "danger" : "zinc"}>{item.portionsLeft === 0 ? "Sold out today" : "Unavailable"}</Pill>}
                      </p>
                    </div>
                    <div className="self-center">
                      <AddToCart
                        disabled={!item.isAvailable || !v.isOpen}
                        line={{ menuItemId: item.id, vendorId: v.id, vendorSlug: v.slug, kitchenName: v.kitchenName, name: item.name, price: item.price }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))}

          <Reviews v={v} />
        </div>

        <aside className="space-y-6">
          {v.story && (
            <div className="card p-6">
              <h2 className="font-display text-lg font-semibold">The kitchen story</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-muted">{v.story}</p>
            </div>
          )}
          {v.photos.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {v.photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={p} src={p} alt={`${v.kitchenName} kitchen`} className="aspect-square w-full rounded-xl object-cover" />
              ))}
            </div>
          )}
          <div className="card p-6">
            <h2 className="font-display text-lg font-semibold">Delivers to</h2>
            <p className="mt-2 text-sm text-muted">{v.zones.map((z) => z.name).join(", ")} ({v.cityName})</p>
          </div>
        </aside>
      </Container>
    </>
  );
}

async function Reviews({ v }: { v: VendorPage }) {
  const [{ reviews, total }, breakdown] = await Promise.all([listVendorReviews(v.id, 1, 6), ratingBreakdown(v.id)]);
  return (
    <section id="reviews" className="mt-12 scroll-mt-24">
      <div className="flex items-end justify-between gap-4">
        <h2 className="font-display text-2xl font-semibold">Ratings & reviews</h2>
        {total > reviews.length && (
          <Link href={`/kitchens/${v.slug}/reviews`} className="shrink-0 text-sm font-semibold text-brand hover:underline">
            See all {total} reviews →
          </Link>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">Only customers whose order was delivered can leave a review.</p>
      <div className="mt-5">
        <RatingSummary avg={v.ratingAvg} count={v.ratingCount} breakdown={breakdown} />
      </div>
      {reviews.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No reviews yet. Be the first: order, enjoy, then rate it from your order page.</p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {reviews.map((r) => (
            <li key={r.id}><ReviewCard r={r} /></li>
          ))}
        </ul>
      )}
    </section>
  );
}
