import Link from "next/link";
import { Building2, ChefHat, ClipboardList, ConciergeBell, CookingPot, Copyright, Mail, ShieldCheck, ShoppingBag, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { siteConfig } from "@/config/site";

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

/** Brand marks (lucide has none). Drawn on a 24×24 grid in the current colour. */
const social: { key: keyof typeof siteConfig.social; label: string; icon: ReactNode }[] = [
  {
    key: "facebook",
    label: "Facebook",
    icon: (
      <>
        <circle cx="12" cy="12" r="10" fill="currentColor" />
        <path fill="#fff4ea" d="M13.4 22v-7.3h2.4l.4-2.8h-2.8v-1.8c0-.8.3-1.4 1.4-1.4h1.5V6.2a19 19 0 0 0-2.2-.1c-2.2 0-3.6 1.3-3.6 3.7v2.1H8.1v2.8h2.4V22z" />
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
        <path fill="#fff4ea" d="m10 9 5.5 3.2L10 15.5z" />
      </>
    ),
  },
  {
    key: "x",
    label: "X",
    icon: <path fill="currentColor" d="M3.5 3.5h5.2l4.2 5.9 5-5.9h2.2l-6.2 7.3 6.6 9.7h-5.2l-4.5-6.4-5.5 6.4H3.1l6.5-7.6zm3 1.5 9.6 14h2.4L8.9 5z" />,
  },
];

export function SiteFooter() {
  return (
    <footer className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#fffaf4_0%,#fff3e6_100%)] text-ink">
      <Decoration />

      <Container className="relative z-10 pt-14 sm:pt-20 lg:pr-52 xl:pr-60">
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-[1.35fr_1fr_1fr] md:gap-0">
          <div className="col-span-2 md:col-span-1 md:pr-10">
            <Logo className="h-16 sm:h-20" />
            <p className="mt-4 max-w-sm text-[15px] leading-relaxed text-ink/80 sm:text-base">{siteConfig.tagline}</p>
            <ul className="mt-6 flex gap-3" aria-label="foodli on social media">
              {social.map((s) => {
                const href = siteConfig.social[s.key];
                const inner = (
                  <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
                    {s.icon}
                  </svg>
                );
                const cls = "grid size-11 place-items-center rounded-full bg-[#fde6d2] text-ink transition";
                return (
                  <li key={s.key}>
                    {href ? (
                      <a href={href} target="_blank" rel="noopener noreferrer" aria-label={s.label} className={`${cls} hover:bg-brand hover:text-white`}>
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
            <div key={col.title} className="md:border-l md:border-[#f3d5bf] md:pl-10 lg:pl-12">
              <h2 className="flex items-center gap-3 font-display text-lg font-bold text-ink sm:gap-4 sm:text-xl">
                <col.Icon aria-hidden className="size-6 text-brand sm:size-7" strokeWidth={1.8} />
                {col.title}
              </h2>
              <ul className="mt-5 space-y-4">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link href={l.href} className="group flex items-center gap-3 text-sm sm:gap-4 sm:text-base md:text-[15px] lg:text-base text-ink/85 transition hover:text-brand sm:text-base">
                      <l.Icon aria-hidden className="size-5 shrink-0 sm:size-6 text-ink/80 transition group-hover:text-brand" strokeWidth={1.6} />
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 border-t border-[#f3d5bf]" />
      </Container>

      <p className="relative z-10 flex items-center justify-center gap-2 px-5 pb-24 pt-6 text-sm text-ink/85 sm:pb-32 sm:text-base">
        <Copyright aria-hidden className="size-5" strokeWidth={1.7} />
        2026 {siteConfig.name}. All rights reserved.
      </p>
    </footer>
  );
}

const Leaf = ({ className, fill }: { className: string; fill: string }) => (
  <svg viewBox="0 0 28 16" className={`absolute ${className}`} aria-hidden>
    <path d="M1 12C6 2 18-1 27 3 22 12 11 17 1 12Z" fill={fill} />
  </svg>
);

/** Soft flames, a chef's hat and a pot behind the content; waves and a flame with a fork along the bottom. */
function Decoration() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {/* Faded flames at the top left */}
      <svg viewBox="0 0 300 420" className="absolute -left-10 -top-10 h-[115%] max-h-[34rem] w-auto opacity-70">
        <path fill="#fde7d4" d="M150 0c-70 70-120 150-95 240 15 55 60 85 50 150C30 350-10 270 5 200 22 120 95 70 150 0Z" />
        <path fill="#fdeedf" d="M235 30c-60 60-75 140-40 210 25 50 25 100-5 150 70-40 100-110 80-180-15-55-60-90-35-180Z" />
      </svg>
      {/* Chef's hat outline, top right */}
      <ChefHat className="absolute -right-2 -top-4 size-44 rotate-6 text-[#fae3cf] max-md:hidden" strokeWidth={0.8} />
      {/* Pot outline, bottom left */}
      <CookingPot className="absolute bottom-24 -left-3 size-28 -rotate-3 text-[#f8dcc4] max-md:hidden" strokeWidth={0.9} />

      <Leaf className="left-[6%] top-[58%] w-8 rotate-[-20deg] max-md:hidden" fill="#fca32b" />
      <Leaf className="bottom-[25%] left-[28%] w-8 rotate-[-25deg] max-md:hidden" fill="#fe9a1a" />
      <Leaf className="right-[22%] top-[24%] w-7 rotate-[70deg] max-lg:hidden" fill="#eb1531" />
      <Leaf className="right-[23%] top-[36%] w-6 rotate-[50deg] max-lg:hidden" fill="#f0442c" />
      <Leaf className="right-[17%] bottom-[24%] w-10 rotate-[-30deg] max-lg:hidden" fill="#fe9a1a" />

      {/* Waves */}
      <svg viewBox="0 0 1440 200" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-24 w-full sm:h-40">
        <defs>
          <linearGradient id="ft-sun" x1="0" x2="1">
            <stop offset="0" stopColor="#feb019" />
            <stop offset=".5" stopColor="#fe8a0c" />
            <stop offset="1" stopColor="#feca04" />
          </linearGradient>
          <linearGradient id="ft-red" x1="0" x2="1">
            <stop offset="0" stopColor="#e3122d" />
            <stop offset="1" stopColor="#eb1531" />
          </linearGradient>
          <linearGradient id="ft-front" x1="0" x2="1">
            <stop offset="0" stopColor="#fe7d02" />
            <stop offset=".6" stopColor="#fe9a0e" />
            <stop offset="1" stopColor="#feca04" />
          </linearGradient>
        </defs>
        <path fill="url(#ft-sun)" d="M0 62c140-34 250 6 380 34 150 32 330 58 530 46 200-12 330-92 530-108v166H0Z" />
        <path fill="url(#ft-red)" d="M0 108c160-30 300 12 450 44 170 36 350 30 530 4 150-22 290-96 460-92v136H0Z" />
        <path fill="url(#ft-front)" d="M0 186c300 4 600 12 830 2 180-8 320-48 450-70 70-12 120-10 160-4v86H0Z" />
      </svg>

      {/* Flame with a fork, bottom right */}
      <svg viewBox="0 0 260 420" className="absolute bottom-0 right-0 h-[19rem] w-auto max-lg:hidden xl:right-6 xl:h-[22rem]">
        <defs>
          <linearGradient id="ft-flame" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#feca04" />
            <stop offset=".45" stopColor="#fe8a0c" />
            <stop offset="1" stopColor="#eb1531" />
          </linearGradient>
        </defs>
        <path fill="url(#ft-flame)" d="M120 10c95 70 130 170 85 250-25 45-75 70-80 130l-5 30H40c-10-80 20-140 70-190 45-45 55-120 10-220Z" />
        <path fill="#feca04" d="M215 120c45 55 40 130-20 190 25-60 30-120 20-190Z" />
        <g transform="rotate(22 160 300)" fill="#f9dcb5">
          <rect x="150" y="262" width="18" height="190" rx="9" />
          <path d="M136 205h46v30c0 18-10 30-23 30s-23-12-23-30Z" />
          <rect x="136" y="150" width="8" height="70" rx="4" />
          <rect x="148" y="146" width="8" height="74" rx="4" />
          <rect x="161" y="146" width="8" height="74" rx="4" />
          <rect x="174" y="150" width="8" height="70" rx="4" />
        </g>
      </svg>
    </div>
  );
}
