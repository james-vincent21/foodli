import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Bike,
  Building2,
  ChefHat,
  ClipboardList,
  ConciergeBell,
  Heart,
  Mail,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Users,
} from "lucide-react";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import burger from "../../../public/hero/burger.png";
import { posterDisplay, posterScript } from "./poster/fonts";
import "./poster/poster.css";

const columns = [
  {
    title: "Order",
    Icon: ShoppingBag,
    links: [
      { label: "Browse kitchens", href: "/search", Icon: ChefHat },
      { label: "Cuisines", href: "/#cuisines", Icon: ConciergeBell },
      { label: "My orders", href: "/orders", Icon: ClipboardList },
    ],
  },
  {
    title: "Company",
    Icon: Building2,
    links: [
      { label: "Become a cook", href: "/become-a-cook", Icon: Users },
      { label: "Contact", href: "/contact", Icon: Mail },
      { label: "Terms & privacy", href: "/legal", Icon: ShieldCheck },
    ],
  },
];

const facts = [
  { label: "Cooked fresh by local home cooks", Icon: ChefHat },
  { label: "Delivered by our own team", Icon: Bike },
  { label: "Pay by card or cash on delivery", Icon: Banknote },
  { label: "Kitchens across the UK", Icon: MapPin },
];

/** Brand marks (lucide has none). Drawn on a 24×24 grid in the current colour. */
const social: { key: keyof typeof siteConfig.social; label: string; icon: ReactNode }[] = [
  {
    key: "facebook",
    label: "Facebook",
    icon: (
      <>
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path fill="var(--social-cut)" d="M13.4 22v-7.3h2.4l.4-2.8h-2.8v-1.8c0-.8.3-1.4 1.4-1.4h1.5V6.2a19 19 0 0 0-2.2-.1c-2.2 0-3.6 1.3-3.6 3.7v2.1H8.1v2.8h2.4V22z" />
      </>
    ),
  },
  {
    key: "instagram",
    label: "Instagram",
    icon: (
      <g fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="3" y="3" width="18" height="18" rx="5.5" />
        <circle cx="12" cy="12" r="4.2" />
        <circle cx="17.3" cy="6.7" r=".6" fill="currentColor" />
      </g>
    ),
  },
  {
    key: "youtube",
    label: "YouTube",
    icon: (
      <>
        <rect x="1.5" y="5" width="21" height="14.5" rx="4.5" fill="currentColor" />
        <path fill="var(--social-cut)" d="m10 9 5.5 3.2L10 15.5z" />
      </>
    ),
  },
  {
    key: "x",
    label: "X",
    icon: <path fill="currentColor" d="M3.5 3.5h5.2l4.2 5.9 5-5.9h2.2l-6.2 7.3 6.6 9.7h-5.2l-4.5-6.4-5.5 6.4H3.1l6.5-7.6zm3 1.5 9.6 14h2.4L8.9 5z" />,
  },
];

/**
 * Site footer in the home page's poster style: a red "Hungry yet?" banner with the burger, the logo and
 * links on the tiled kitchen wall, and a scalloped red strip with the copyright.
 */
export function SiteFooter() {
  return (
    <footer className="how-wall relative isolate overflow-hidden pt-16 text-ink sm:pt-20">
      <Doodles />

      <Container className="relative">
        <CtaBanner />

        <div className="mt-14 grid grid-cols-2 gap-x-6 gap-y-10 sm:mt-16 lg:grid-cols-[1.4fr_1fr_1fr_1.3fr] lg:gap-x-10">
          <div className="col-span-2 lg:col-span-1">
            <Logo className="h-16 sm:h-20" />
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink/80">{siteConfig.tagline}</p>
            <ul className="mt-6 flex gap-3" aria-label="foodli on social media">
              {social.map((s) => {
                const href = siteConfig.social[s.key];
                const inner = (
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                    {s.icon}
                  </svg>
                );
                const cls =
                  "grid size-11 place-items-center rounded-full bg-white text-brand shadow-sm ring-1 ring-brand/10 transition [--social-cut:#fff]";
                return (
                  <li key={s.key}>
                    {href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={s.label}
                        className={cn(cls, "hover:-translate-y-0.5 hover:rotate-[-6deg] hover:bg-brand hover:text-white hover:[--social-cut:var(--color-brand)]")}
                      >
                        {inner}
                      </a>
                    ) : (
                      <span title={s.label} className={cls}>
                        {inner}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          {columns.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <ColumnTitle Icon={col.Icon}>{col.title}</ColumnTitle>
              <ul className="mt-5 space-y-3.5">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="group flex items-center gap-3 text-[15px] text-ink/85 transition hover:text-brand">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-white text-brand shadow-sm ring-1 ring-brand/10 transition group-hover:bg-brand group-hover:text-white">
                        <l.Icon aria-hidden className="size-4" strokeWidth={2} />
                      </span>
                      <span className="transition group-hover:translate-x-0.5">{l.label}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="col-span-2 lg:col-span-1">
            <ColumnTitle Icon={Sparkles}>Good to know</ColumnTitle>
            <ul className="mt-5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {facts.map((f) => (
                <li key={f.label} className="flex items-center gap-3 rounded-2xl bg-white/80 px-3.5 py-2.5 text-sm text-ink/85 ring-1 ring-brand/10">
                  <f.Icon aria-hidden className="size-5 shrink-0 text-accent" strokeWidth={2} />
                  {f.label}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      <BottomStrip />
    </footer>
  );
}

function ColumnTitle({ Icon, children }: { Icon: typeof ShoppingBag; children: ReactNode }) {
  return (
    <h2 className={cn("flex items-center gap-2 text-xl uppercase tracking-wide text-brand", posterDisplay.className)}>
      <Icon aria-hidden className="size-5 text-accent" strokeWidth={2.4} />
      {children}
    </h2>
  );
}

/** "Hungry yet?": a red banner with the burger bursting out of its right side. */
function CtaBanner() {
  return (
    <div className="pop-in-view relative overflow-hidden rounded-[2rem] bg-brand px-7 py-9 text-white shadow-[0_24px_60px_-28px_rgb(214_29_46/0.7)] sm:px-12 sm:py-12 md:pr-[22rem] lg:pr-[26rem]">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-28 size-[26rem] rounded-full bg-accent/45 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgb(255_255_255/0.09)_1.5px,transparent_1.5px)] bg-[size:24px_24px]" />

      <div className="relative">
        <p className={cn("poster-script poster-script-inverse text-xl sm:text-2xl", posterScript.className)}>Hungry yet?</p>
        <p className={cn("poster-title poster-title-inverse mt-1 text-4xl sm:text-5xl", posterDisplay.className)}>Dinner&apos;s cooking next door</p>
        <p className="mt-4 max-w-md text-red-50/90">Find a home cook near you and order in a few taps, or share your own cooking with the neighbourhood.</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <ButtonLink href="/search" variant="inverse" size="lg" className="group">
            Find a kitchen <ArrowRight aria-hidden className="size-5 transition group-hover:translate-x-0.5" />
          </ButtonLink>
          <ButtonLink href="/become-a-cook" size="lg" className="bg-white/12 ring-1 ring-white/40 hover:bg-white/20">
            <ChefHat aria-hidden className="size-5" /> Become a cook
          </ButtonLink>
        </div>
      </div>

      {/* The burger on a sunny plate, with a sticker. */}
      <div aria-hidden className="relative mx-auto mt-8 w-64 md:absolute md:-bottom-6 md:right-8 md:mt-0 md:w-80 lg:right-14 lg:w-96">
        <div className="absolute inset-x-4 bottom-3 top-10 rounded-full bg-[#ffd23f]/35 blur-2xl" />
        <Image src={burger} alt="" sizes="(min-width: 1024px) 384px, 320px" className="how-bob relative w-full drop-shadow-[0_18px_22px_rgb(80_8_18/0.35)]" />
        <span
          className={cn(
            "absolute -left-2 top-6 rotate-[-8deg] rounded-full border-[3px] border-white bg-[#ffd23f] px-3.5 pb-0.5 pt-1.5 text-sm uppercase text-brand shadow-lg sm:text-base",
            posterDisplay.className,
          )}
        >
          Made today
        </span>
      </div>
    </div>
  );
}

/** The red strip at the very bottom, with a scalloped top edge like an awning. */
function BottomStrip() {
  return (
    <div className="relative mt-16 sm:mt-20">
      {/* Fixed-size scallops repeated across the width, so they never stretch. */}
      <div
        aria-hidden
        className="h-4 w-full bg-[radial-gradient(circle_at_50%_100%,var(--color-brand)_15.5px,transparent_16.5px)] bg-[size:32px_16px] bg-repeat-x"
      />
      <div className="bg-brand text-white">
        <Container className="flex flex-col items-center justify-between gap-3 py-5 text-sm sm:flex-row">
          <p>
            &copy; 2026 {siteConfig.name}. All rights reserved.
          </p>
          <p className="flex items-center gap-1.5 text-red-50/90">
            Home-cooked with <Heart aria-hidden className="size-4 fill-[#ffd23f] text-[#ffd23f]" /> in the UK
          </p>
          <nav aria-label="Legal" className="flex gap-5 text-red-50/90">
            <Link href="/legal" className="transition hover:text-white hover:underline">
              Terms &amp; privacy
            </Link>
            <Link href="/contact" className="transition hover:text-white hover:underline">
              Contact
            </Link>
          </nav>
        </Container>
      </div>
    </div>
  );
}

/** Faint kitchen doodles on the wall behind the links. */
function Doodles() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 text-brand/[0.07]">
      <ChefHat className="absolute -left-6 bottom-28 size-40 -rotate-12 max-md:hidden" strokeWidth={1} />
      <ConciergeBell className="absolute bottom-36 right-6 size-32 rotate-6 max-lg:hidden" strokeWidth={1} />
      <Heart className="absolute left-[42%] bottom-20 size-14 rotate-12 max-lg:hidden" strokeWidth={1.4} />
    </div>
  );
}
