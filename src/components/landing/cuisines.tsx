import { FoodIcon } from "@/components/ui/icons";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { listCuisines } from "@/server/services/catalog";

export function Cuisines() {
  return (
    <section id="cuisines" className="scroll-mt-20 py-16">
      <Container>
        <div className="flex items-end justify-between gap-4">
          <SectionHeading title="What are you craving?" />
          <Link href="/search" className="shrink-0 text-sm font-semibold text-brand hover:underline">
            All kitchens →
          </Link>
        </div>
        <Suspense fallback={<div className="mt-8 h-36 animate-pulse rounded-2xl bg-cream" />}>
          <CuisineList />
        </Suspense>
      </Container>
    </section>
  );
}

async function CuisineList() {
  await connection();
  const cuisines = await listCuisines();
  return (
    <ul className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
      {cuisines.map((c) => (
        <li key={c.id} className="h-full">
          <Link
            href={`/search?cuisine=${c.slug}`}
            className="group flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-cream bg-cream px-3 py-6 text-center transition hover:-translate-y-1 hover:border-peach hover:bg-white hover:shadow-md"
          >
            <span className="grid size-16 place-items-center rounded-2xl bg-white text-brand shadow-sm shadow-peach/30 transition group-hover:scale-110 group-hover:bg-brand group-hover:text-white">
              <FoodIcon name={c.icon} className="size-8" />
            </span>
            <span className="flex min-h-10 items-center text-sm font-semibold leading-tight">{c.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
