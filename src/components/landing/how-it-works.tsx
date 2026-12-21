import { Bike, ChefHat, CookingPot, ShoppingBasket } from "lucide-react";
import type { CSSProperties } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { steps } from "@/lib/landing-data";
import { posterDisplay } from "./poster/fonts";
import { PosterHeading } from "./poster/poster-heading";

/** One picture per step, on its own warm tint. */
const art = [
  { Icon: ChefHat, tint: "bg-peach/60" },
  { Icon: ShoppingBasket, tint: "bg-sun/35" },
  { Icon: CookingPot, tint: "bg-red-200/70" },
  { Icon: Bike, tint: "bg-accent/30" },
];

export function HowItWorks() {
  return (
    <section id="how" className="how-wall relative scroll-mt-16 overflow-hidden py-20 md:py-24">
      <Container className="relative">
        <PosterHeading eyebrow="How it works" title="Many kitchens, one order, one delivery." />

        <div className="relative mt-14">
          {/* The road from the first step to the last. */}
          <svg aria-hidden viewBox="0 0 1000 60" preserveAspectRatio="none" className="absolute inset-x-[10%] top-12 hidden h-14 w-[80%] lg:block">
            <path d="M0 30C120 -6 250 66 375 30S625 -6 750 30 900 60 1000 30" fill="none" stroke="#d61d2e" strokeOpacity="0.35" strokeWidth="3" strokeDasharray="10 12" vectorEffect="non-scaling-stroke" />
          </svg>

          <ol className="relative grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, i) => {
              const { Icon, tint } = art[i % art.length];
              return (
                <li key={step.title} className="pop-in-view" style={{ "--i": i } as CSSProperties}>
                  <div className="group relative flex h-full items-center gap-5 rounded-[1.75rem] bg-white p-5 text-left sm:flex-col sm:gap-0 sm:px-6 sm:pb-7 sm:pt-8 sm:text-center shadow-[0_18px_38px_-24px_rgba(127,16,32,0.45)] ring-1 ring-line transition duration-300 hover:-translate-y-1.5 hover:ring-brand/25">
                    <span className={cn("relative grid size-20 shrink-0 place-items-center rounded-full transition duration-300 group-hover:scale-105 sm:size-24", tint)}>
                      <span className="grid size-[76%] place-items-center rounded-full bg-white shadow-[0_10px_18px_-10px_rgba(127,16,32,0.4)]">
                        <Icon aria-hidden className="how-bob size-8 text-brand sm:size-9" strokeWidth={1.6} style={{ animationDelay: `${i * -0.6}s` }} />
                      </span>
                      <span
                        className={cn(
                          "absolute -right-3 -top-2 grid size-11 -rotate-12 place-items-center rounded-full border-[3px] border-white bg-[#ffd23f] text-lg text-brand shadow-md",
                          posterDisplay.className,
                        )}
                      >
                        {String(i + 1).padStart(2, "0")}
                      </span>
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-bold text-ink sm:mt-6">{step.title}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink/75 sm:mt-2">{step.body}</p>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </Container>
    </section>
  );
}
