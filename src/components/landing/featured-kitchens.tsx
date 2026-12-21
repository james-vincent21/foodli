import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { getFeaturedVendors, listCities, searchVendors } from "@/server/services/catalog";
import { KitchenCard, KitchenGridSkeleton } from "./kitchen-card";

/** Paid homepage promotion slots. */
export function FeaturedKitchens() {
  return (
    <section id="kitchens" className="scroll-mt-20 py-16">
      <Container>
        <div className="flex items-end justify-between gap-4">
          <SectionHeading eyebrow="Featured kitchens" title="Loved by your neighbours" />
          <Link href="/search" className="shrink-0 text-sm font-semibold text-brand hover:underline">
            All kitchens →
          </Link>
        </div>
        <Suspense fallback={<KitchenGridSkeleton />}>
          <FeaturedGrid />
        </Suspense>
      </Container>
    </section>
  );
}

async function FeaturedGrid() {
  await connection();
  let kitchens = await getFeaturedVendors(6);
  // No paid slot running: show the best-rated kitchens so the section is never empty.
  const featured = kitchens.length > 0;
  if (!featured) kitchens = await searchVendors({ take: 3 });
  if (kitchens.length === 0) return <p className="mt-8 text-muted">Kitchens are joining soon. Check back shortly!</p>;
  return (
    <div className="mt-8 grid gap-6 md:grid-cols-3">
      {kitchens.map((k) => (
        <KitchenCard key={k.id} kitchen={k} featured={featured} />
      ))}
    </div>
  );
}

/** "Kitchens in <city>", with a tab per city. The city comes from ?city=. */
export function CityKitchens({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <section className="bg-cream-soft py-16">
      <Container>
        <Suspense fallback={<KitchenGridSkeleton />}>
          <CityKitchensInner searchParams={searchParams} />
        </Suspense>
      </Container>
    </section>
  );
}

async function CityKitchensInner({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  await connection();
  const cities = await listCities();
  if (cities.length === 0) return null;
  const current = cities.find((c) => c.slug === params.city) ?? cities[0];
  const kitchens = await searchVendors({ city: current.slug, take: 6 });
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading eyebrow="Near you" title={`Home kitchens in ${current.name}`} />
        <nav aria-label="Cities" className="flex flex-wrap gap-2">
          {cities.map((c) => (
            <Link
              key={c.id}
              href={`/?city=${c.slug}#near-you`}
              scroll={false}
              aria-current={c.id === current.id ? "true" : undefined}
              className={
                c.id === current.id
                  ? "rounded-full bg-brand px-4 py-1.5 text-sm font-semibold text-white"
                  : "rounded-full border border-line bg-white px-4 py-1.5 text-sm font-medium hover:border-brand/40"
              }
            >
              {c.name}
            </Link>
          ))}
        </nav>
      </div>
      <div id="near-you" className="scroll-mt-24" />
      {kitchens.length === 0 ? (
        <p className="mt-8 text-muted">No kitchens in {current.name} yet. Are you a home cook here? <Link href="/become-a-cook" className="font-semibold text-brand">Join foodli</Link>.</p>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {kitchens.map((k) => (
            <KitchenCard key={k.id} kitchen={k} />
          ))}
        </div>
      )}
      <Link href={`/search?city=${current.slug}`} className="mt-8 inline-block text-sm font-semibold text-brand hover:underline">
        See all kitchens in {current.name} →
      </Link>
    </>
  );
}
