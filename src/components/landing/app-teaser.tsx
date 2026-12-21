import { BellRing, MapPinned, ShoppingBag } from "lucide-react";
import type { CSSProperties } from "react";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/cn";
import { siteConfig } from "@/config/site";
import { PhoneMockup } from "./phone-mockup";
import { posterDisplay } from "./poster/fonts";
import { PosterHeading } from "./poster/poster-heading";
import { StoreBadge } from "./store-badge";

const points = [
  { Icon: ShoppingBag, text: "Order from several cooks in one checkout" },
  { Icon: MapPinned, text: "Live tracking for every cook's part of your order" },
  { Icon: BellRing, text: "Home cooks: accept orders and see earnings on the go" },
];

export function AppTeaser() {
  return (
    <section className="pb-24">
      <Container>
        <div className="how-wall relative grid items-center gap-10 overflow-hidden rounded-[2rem] px-8 pt-12 ring-1 ring-line md:grid-cols-[1.1fr_1fr] md:px-14 md:pt-0">
          <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-peach/50 blur-3xl" />

          <div className="relative md:py-14">
            <PosterHeading eyebrow="Coming soon" title={`${siteConfig.name} in your pocket`} />
            <p className="mt-5 max-w-md text-ink/75">
              The iOS and Android app uses the same account as the website, so your orders and saved addresses are already
              there.
            </p>
            <ul className="mt-6 grid gap-3 text-sm">
              {points.map(({ Icon, text }, i) => (
                <li key={text} className="pop-in-view flex items-center gap-3 rounded-2xl bg-white/80 p-3 font-medium text-ink shadow-sm ring-1 ring-line" style={{ "--i": i } as CSSProperties}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand">
                    <Icon aria-hidden className="size-[18px]" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <StoreBadge store="apple" />
              <StoreBadge store="google" />
            </div>
          </div>

          <div className="relative mx-auto w-60 pb-12 md:w-72 md:py-12">
            <div className="hero-float">
              <PhoneMockup className="drop-shadow-2xl" />
            </div>
            <span
              className={cn(
                "absolute -left-10 top-1/3 -rotate-12 rounded-full border-[3px] border-white bg-[#ffd23f] px-3 pb-0.5 pt-1 text-sm uppercase text-brand shadow-lg md:-left-14",
                posterDisplay.className,
              )}
            >
              iOS &amp; Android
            </span>
          </div>
        </div>
      </Container>
    </section>
  );
}
