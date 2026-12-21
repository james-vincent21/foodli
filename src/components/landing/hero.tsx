import { Star } from "lucide-react";
import { Container } from "@/components/ui/container";
import { stats } from "@/lib/landing-data";
import { HeroScene } from "./hero-scene";
import { SearchBar } from "./search-bar";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="pointer-events-none absolute -right-48 -top-48 size-144 rounded-full bg-peach/40 blur-3xl" />
      <div className="pointer-events-none absolute -left-48 top-1/4 size-96 rounded-full bg-cream blur-3xl" />
      <Container className="relative grid items-center gap-12 pb-20 pt-12 md:grid-cols-[1.05fr_1fr] md:pt-20">
        <div>
          <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-muted">
            <span className="size-2 rounded-full bg-lime ring-2 ring-lime/30" /> Home cooks near you are taking orders
          </p>
          <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight md:text-6xl">
            Food from real home kitchens, <span className="text-flame pr-1 italic">delivered</span>.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted">
            Order from several local home cooks in one checkout. Pay once, then track every dish from
            their kitchen to your door.
          </p>

          <div className="mt-8">
            <SearchBar />
          </div>

          <dl className="mt-10 flex gap-10">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="flex items-center gap-1 font-display text-2xl font-semibold">
                  {s.value}
                  {"star" in s && <Star aria-hidden className="size-5 fill-amber-400 text-amber-400" />}
                </dt>
                <dd className="text-sm text-muted">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>

        <HeroScene className="mx-auto max-w-lg drop-shadow-xl" />
      </Container>
    </section>
  );
}
