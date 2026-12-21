import { Check } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { cookBenefits } from "@/lib/landing-data";

export function ForCooks() {
  return (
    <section id="cooks" className="scroll-mt-20 pb-20">
      <Container>
        <div className="grid items-center gap-10 overflow-hidden rounded-[2rem] bg-flame p-8 text-white md:grid-cols-2 md:p-14">
          <div>
            <SectionHeading tone="brand" eyebrow="For home cooks" title="Turn your kitchen into a small business." />
            <p className="mt-4 text-red-50/90">
              List your dishes, set how many portions you can cook each day, and accept the orders you
              want. We handle payment and delivery, and pay out your earnings after each order.
            </p>
            <ButtonLink href="/become-a-cook" variant="inverse" size="lg" className="mt-8">
              Apply to sell
            </ButtonLink>
          </div>
          <ul className="grid gap-3 text-sm">
            {cookBenefits.map((t) => (
              <li key={t} className="flex gap-3 rounded-2xl bg-white/10 p-4">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-lime text-xs font-bold text-lime-deep"><Check aria-hidden className="size-3.5" strokeWidth={3} /></span>
                {t}
              </li>
            ))}
          </ul>
        </div>
      </Container>
    </section>
  );
}
