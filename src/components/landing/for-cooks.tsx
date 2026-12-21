import { ArrowRight, Check, ChefHat, PoundSterling } from "lucide-react";
import type { CSSProperties } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { cookBenefits } from "@/lib/landing-data";
import { posterDisplay } from "./poster/fonts";
import { PosterHeading } from "./poster/poster-heading";

export function ForCooks() {
  return (
    <section id="cooks" className="scroll-mt-20 pb-20 md:pb-24">
      <Container>
        <div className="pop-in-view relative grid items-center gap-10 overflow-hidden rounded-[2rem] bg-brand p-8 text-white md:grid-cols-[1.1fr_1fr] md:p-14">
          {/* Soft glow and a scatter of dots on the red. */}
          <div aria-hidden className="pointer-events-none absolute -right-32 -top-32 size-[28rem] rounded-full bg-accent/40 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/0.08)_1.5px,transparent_1.5px)] bg-[size:26px_26px]" />

          <div className="relative">
            <PosterHeading tone="inverse" eyebrow="For home cooks" title="Turn your kitchen into a small business" />
            <p className="mt-5 max-w-lg text-red-50/90">
              List your dishes, set how many portions you can cook each day, and accept the orders you want. We handle
              payment and delivery, and pay out your earnings after each order.
            </p>
            <ButtonLink href="/become-a-cook" variant="inverse" size="lg" className="group mt-8">
              Apply to sell <ArrowRight aria-hidden className="size-5 transition group-hover:translate-x-0.5" />
            </ButtonLink>
          </div>

          <div className="relative">
            {/* The cook's badge, with an earnings sticker. */}
            <div className="relative mx-auto mb-8 grid size-36 place-items-center rounded-full bg-white/15 md:mx-0">
              <span className="grid size-[78%] place-items-center rounded-full bg-white shadow-xl">
                <ChefHat aria-hidden className="how-bob size-14 text-brand" strokeWidth={1.5} />
              </span>
              <span
                className={cn(
                  "absolute -right-16 top-2 flex rotate-6 items-center gap-1 rounded-full border-[3px] border-white bg-[#ffd23f] px-3 pb-0.5 pt-1 text-sm uppercase text-brand shadow-lg",
                  posterDisplay.className,
                )}
              >
                <PoundSterling aria-hidden className="size-4" strokeWidth={3} /> Paid per order
              </span>
            </div>
            <ul className="grid gap-3 text-sm">
              {cookBenefits.map((t, i) => (
                <li key={t} className="pop-in-view flex items-center gap-3 rounded-2xl bg-white/12 p-3.5 ring-1 ring-white/15" style={{ "--i": i } as CSSProperties}>
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-white text-brand">
                    <Check aria-hidden className="size-4" strokeWidth={3} />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
