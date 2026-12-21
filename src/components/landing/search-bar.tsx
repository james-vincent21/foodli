import { connection } from "next/server";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { CitySelect } from "@/components/landing/city-select";
import { listCities } from "@/server/services/catalog";

/** Plain GET form to /search, so search works without JavaScript. */
export function SearchBar() {
  return (
    <form
      action="/search"
      className="flex w-full max-w-2xl flex-col gap-3 rounded-3xl border border-line bg-white p-3 shadow-xl shadow-red-900/10 sm:flex-row sm:items-center"
    >
      <Suspense fallback={<CitySelect cities={[]} />}>
        <Cities />
      </Suspense>
      <label className="sr-only" htmlFor="q">Search</label>
      <input
        id="q"
        name="q"
        placeholder="Search a dish, cuisine or kitchen"
        className="h-14 min-w-0 flex-1 rounded-xl px-4 text-base outline-none placeholder:text-muted/70 focus:ring-2 focus:ring-brand/40"
      />
      <Button type="submit" size="lg" className="h-14 rounded-xl px-8 text-base sm:min-w-40">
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

