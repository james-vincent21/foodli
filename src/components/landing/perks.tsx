import { BadgeCheck, CalendarClock, WalletCards } from "lucide-react";
import type { CSSProperties } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { perks } from "@/lib/landing-data";
import { PosterHeading } from "./poster/poster-heading";

/** A picture and a warm tint per perk, in order. */
const art = [
  { Icon: CalendarClock, card: "bg-peach-soft", ring: "bg-peach/60" },
  { Icon: WalletCards, card: "bg-sun-soft", ring: "bg-sun/40" },
  { Icon: BadgeCheck, card: "bg-red-50", ring: "bg-red-200/70" },
];

export function Perks() {
  return (
    <section className="py-20 md:py-24">
      <Container>
        <PosterHeading eyebrow="Why foodli" title="Made for hungry neighbours" />
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {perks.map((p, i) => {
            const { Icon, card, ring } = art[i % art.length];
            return (
              <li key={p.title} className="pop-in-view" style={{ "--i": i } as CSSProperties}>
                <div className={cn("group relative h-full overflow-hidden rounded-[1.75rem] p-7 transition duration-300 hover:-translate-y-1.5", card)}>
                  {/* A big faint copy of the picture in the corner. */}
                  <Icon aria-hidden className="absolute -bottom-6 -right-6 size-36 text-brand/[0.06] transition duration-500 group-hover:-rotate-12" strokeWidth={1.25} />
                  <span className={cn("relative grid size-20 place-items-center rounded-full", ring)}>
                    <span className="grid size-[76%] place-items-center rounded-full bg-white shadow-[0_10px_18px_-10px_rgba(127,16,32,0.4)] transition duration-300 group-hover:rotate-[14deg]">
                      <Icon aria-hidden className="size-8 text-brand" strokeWidth={1.6} />
                    </span>
                  </span>
                  <h3 className="relative mt-6 font-display text-xl font-bold text-ink">{p.title}</h3>
                  <p className="relative mt-2 text-sm leading-relaxed text-ink/75">{p.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
