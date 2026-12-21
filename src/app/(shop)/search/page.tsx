import { FoodIcon } from "@/components/ui/icons";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { KitchenCard, KitchenGridSkeleton } from "@/components/landing/kitchen-card";
import { EmptyState } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { listCities, listCuisines, searchVendors } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Find home kitchens" };

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <Container className="py-10">
      <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Find home kitchens</h1>
      <Suspense fallback={<KitchenGridSkeleton n={6} />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Results({ searchParams }: { searchParams: SP }) {
  const p = await searchParams;
  await connection();
  const filters = { city: one(p.city), cuisine: one(p.cuisine), q: one(p.q), open: one(p.open) === "1", sort: one(p.sort) === "new" ? ("new" as const) : ("rating" as const) };
  const [cities, cuisines, kitchens] = await Promise.all([listCities(), listCuisines(), searchVendors(filters)]);
  const cityName = cities.find((c) => c.slug === filters.city)?.name;
  const cuisineName = cuisines.find((c) => c.slug === filters.cuisine)?.name;

  return (
    <>
      <form action="/search" className="card mt-6 grid gap-3 p-4 md:grid-cols-[1.4fr_1fr_1fr_auto_auto] md:items-end">
        <label>
          <span className="label">Search</span>
          <input name="q" defaultValue={filters.q} placeholder="Dish, cuisine or kitchen" className="field" />
        </label>
        <label>
          <span className="label">City</span>
          <select name="city" defaultValue={filters.city} className="field">
            <option value="">All cities</option>
            {cities.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label>
          <span className="label">Cuisine</span>
          <select name="cuisine" defaultValue={filters.cuisine} className="field">
            <option value="">All cuisines</option>
            {cuisines.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
          </select>
        </label>
        <label className="flex h-11 items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="open" value="1" defaultChecked={filters.open} className="size-4 accent-brand" />
          Taking orders now
        </label>
        <Button type="submit">Search</Button>
      </form>

      <div className="mt-6 flex flex-wrap gap-2">
        {cuisines.map((c) => {
          const active = c.slug === filters.cuisine;
          const qs = new URLSearchParams({ ...(filters.city && { city: filters.city }), ...(filters.q && { q: filters.q }), ...(filters.open && { open: "1" }), ...(!active && { cuisine: c.slug }) });
          return (
            <Link key={c.id} href={`/search?${qs}`} className={active ? "inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1.5 text-sm font-semibold text-white" : "inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-brand/40"}>
              <FoodIcon name={c.icon} className="size-4" /> {c.name}
            </Link>
          );
        })}
      </div>

      <p className="mt-8 text-sm text-muted">
        {kitchens.length} kitchen{kitchens.length === 1 ? "" : "s"}
        {cuisineName ? ` for ${cuisineName}` : ""}
        {cityName ? ` in ${cityName}` : ""}
        {filters.q ? ` matching “${filters.q}”` : ""}
      </p>
      {kitchens.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No kitchens found" icon={Search}>
            Try another cuisine or city, or <Link href="/search" className="font-semibold text-brand">clear the filters</Link>.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {kitchens.map((k) => <KitchenCard key={k.id} kitchen={k} />)}
        </div>
      )}
    </>
  );
}
