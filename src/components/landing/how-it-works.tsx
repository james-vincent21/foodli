import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { steps } from "@/lib/landing-data";

export function HowItWorks() {
  return (
    <section id="how" className="scroll-mt-16 bg-black py-20 text-white">
      <Container>
        <SectionHeading tone="brand" eyebrow="How it works" title="Many kitchens, one order, one delivery." />
        <ol className="mt-12 grid gap-8 md:grid-cols-4">
          {steps.map((step, i) => (
            <li key={step.title} className="border-t border-white/30 pt-6">
              <span className="font-display text-4xl font-semibold text-white">0{i + 1}</span>
              <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/85">{step.body}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
