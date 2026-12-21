import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { listCities } from "@/server/services/catalog";

/** Plain GET form to /search, so search works without JavaScript. */
export function SearchBar() {
  return (
    <form
      action="/search"
      className="flex max-w-xl flex-col gap-2 rounded-2xl border border-line bg-white p-2 shadow-lg shadow-red-900/5 sm:flex-row"
    >
      <label className="sr-only" htmlFor="city">City</label>
      <Suspense fallback={<CitySelect cities={[]} />}>
        <Cities />
      </Suspense>
      <label className="sr-only" htmlFor="q">Search</label>
      <input
        id="q"
        name="q"
        placeholder="Search a dish, cuisine or kitchen"
        className="h-12 flex-1 rounded-xl px-4 text-sm outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-brand/40"
      />
      <Button type="submit" size="lg" className="rounded-xl">
        Find food
      </Button>
    </form>
  );
}

async function Cities() {
  await connection();
  const cities = await listCities();
  return <CitySelect cities={cities.map((c) => ({ slug: c.slug, name: c.name }))} />;
}

function CitySelect({ cities }: { cities: { slug: string; name: string }[] }) {
  return (
    <select
      id="city"
      name="city"
      className="h-12 rounded-xl bg-brand-soft px-4 text-sm font-medium outline-none focus:ring-2 focus:ring-brand/40"
    >
      <option value="">All cities</option>
      {cities.map((c) => (
        <option key={c.slug} value={c.slug}>
          {c.name}
        </option>
      ))}
    </select>
  );
}
