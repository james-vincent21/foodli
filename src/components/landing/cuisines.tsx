import { FoodIcon } from "@/components/ui/icons";
import Link from "next/link";
import { connection } from "next/server";
import type { CSSProperties } from "react";
import { Suspense } from "react";
import { Container } from "@/components/ui/container";
import { listCuisines } from "@/server/services/catalog";
import { publicUrl } from "@/server/storage";
import { PosterHeading } from "./poster/poster-heading";

/** Warm tints behind each plate, in turn. */
const tints = ["bg-peach/55", "bg-sun/30", "bg-red-200/60", "bg-accent/25", "bg-peach/35"];

export function Cuisines() {
  return (
    <section id="cuisines" className="relative scroll-mt-20 overflow-hidden pb-6 pt-16 md:pb-8 md:pt-20">
      <Container>
        <PosterHeading eyebrow="Hungry?" title="What are you craving?" action={{ href: "/search", label: "All kitchens" }} />
        <Suspense fallback={<CuisineSkeleton />}>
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
    <ul className="mt-10 grid grid-cols-4 gap-x-3 gap-y-7 sm:gap-x-5 lg:grid-cols-8">
      {cuisines.map((c, i) => (
        <li key={c.id} className="pop-in-view" style={{ "--i": i % 8 } as CSSProperties}>
          <Link href={`/search?cuisine=${c.slug}`} className="group flex flex-col items-center gap-3 text-center outline-none">
            <span
              className={`grid aspect-square w-full max-w-28 place-items-center rounded-full ${tints[i % tints.length]} transition duration-300 group-hover:scale-105 group-focus-visible:ring-2 group-focus-visible:ring-brand`}
            >
              {/* A plate seen from above: white rim, a fine inner well and the dish in the middle. */}
              <span className="relative grid size-[80%] place-items-center rounded-full bg-white shadow-[0_12px_20px_-10px_rgba(127,16,32,0.35)] transition duration-300 group-hover:-translate-y-1 group-hover:rotate-[14deg]">
                {c.image ? (
                  // The dish photo sits in the plate's well.
                  // eslint-disable-next-line @next/next/no-img-element -- CDN images with their own transforms
                  <img src={publicUrl(c.image, 240)!} alt="" className="absolute inset-[11%] size-[78%] rounded-full object-cover transition duration-300 group-hover:scale-105" />
                ) : (
                  <>
                    <span className="absolute inset-[13%] rounded-full border border-line bg-cream-soft" />
                    <FoodIcon name={c.icon} className="relative size-[42%] text-brand transition duration-300 group-hover:scale-110" />
                  </>
                )}
              </span>
            </span>
            <span className="flex min-h-10 items-start text-sm font-semibold leading-tight text-ink transition group-hover:text-brand">
              {c.name}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CuisineSkeleton() {
  return (
    <div className="mt-10 grid grid-cols-4 gap-x-3 gap-y-7 sm:gap-x-5 lg:grid-cols-8">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex flex-col items-center gap-3">
          <div className="aspect-square w-full max-w-28 animate-pulse rounded-full bg-cream" />
          <div className="h-3 w-16 animate-pulse rounded bg-cream" />
        </div>
      ))}
    </div>
  );
}
