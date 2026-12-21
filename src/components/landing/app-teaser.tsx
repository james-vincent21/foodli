import { Check } from "lucide-react";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";
import { PhoneMockup } from "./phone-mockup";
import { StoreBadge } from "./store-badge";

const points = [
  "Order from several cooks in one checkout",
  "Live tracking for every cook's part of your order",
  "Home cooks: accept orders and see earnings on the go",
];

export function AppTeaser() {
  return (
    <section className="pb-24">
      <Container>
        <div className="relative grid items-center gap-10 overflow-hidden rounded-[2rem] border border-cream bg-cream px-8 pt-12 md:grid-cols-[1.1fr_1fr] md:px-14 md:pt-0">
          <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-peach/50 blur-3xl" />

          <div className="relative md:py-14">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand">Mobile app · coming soon</p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-tight md:text-4xl">
              {siteConfig.name} in your pocket
            </h2>
            <p className="mt-4 max-w-md text-muted">
              The iOS and Android app uses the same account as the website, so your orders and saved
              addresses are already there.
            </p>
            <ul className="mt-6 space-y-2 text-sm">
              {points.map((p) => (
                <li key={p} className="flex items-center gap-3">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-brand text-[10px] font-bold text-white"><Check aria-hidden className="size-3.5" strokeWidth={3} /></span>
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <StoreBadge store="apple" />
              <StoreBadge store="google" />
            </div>
          </div>

          <div className="relative mx-auto w-60 pb-12 md:w-72 md:py-12">
            <PhoneMockup className="drop-shadow-2xl" />
          </div>
        </div>
      </Container>
    </section>
  );
}
