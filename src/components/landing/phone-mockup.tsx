import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import { HeroScene } from "./hero-scene";

const INK = "#1c1212";
const MUTED = "#6b5b5b";
const RED = "#d61d2e";

const tabs = [
  { label: "Home", x: 60, active: false },
  { label: "Search", x: 120, active: false },
  { label: "Orders", x: 180, active: true },
  { label: "Account", x: 240, active: false },
];

/** iPhone frame with the app's order-tracking screen. The delivery scene inside is animated. */
export function PhoneMockup({ className }: { className?: string }) {
  return (
    <svg
      viewBox="-4 0 308 610"
      className={cn("h-auto w-full", className)}
      role="img"
      aria-label={`${siteConfig.name} app on an iPhone, tracking an order from two home cooks`}
      fontFamily="inherit"
    >
      <defs>
        <clipPath id="phone-screen">
          <rect x="14" y="14" width="272" height="582" rx="38" />
        </clipPath>
      </defs>

      {/* Side buttons */}
      <g fill="#2b1f1f">
        <rect x="-4" y="118" width="5" height="26" rx="2" />
        <rect x="-4" y="160" width="5" height="46" rx="2" />
        <rect x="-4" y="214" width="5" height="46" rx="2" />
        <rect x="299" y="176" width="5" height="70" rx="2" />
      </g>

      {/* Body */}
      <rect width="300" height="610" rx="50" fill={INK} />
      <rect x="4" y="4" width="292" height="602" rx="46" fill="#3a2c2c" />
      <rect x="8" y="8" width="284" height="594" rx="42" fill="#0b0707" />

      <g clipPath="url(#phone-screen)">
        <rect x="14" y="14" width="272" height="582" fill="#ffffff" />

        {/* Status bar */}
        <text x="44" y="44" fontSize="14" fontWeight="700" fill={INK}>9:41</text>
        <g fill={INK}>
          <rect x="222" y="36" width="3" height="6" rx="1" />
          <rect x="227" y="34" width="3" height="8" rx="1" />
          <rect x="232" y="32" width="3" height="10" rx="1" />
          <rect x="244" y="32" width="22" height="11" rx="3" fill="none" stroke={INK} strokeWidth="1.2" />
          <rect x="246" y="34" width="16" height="7" rx="1.5" />
        </g>

        {/* Header */}
        <circle cx="44" cy="84" r="13" fill={RED} />
        <path d="M37 83h14a7 7 0 0 1-14 0Z" fill="#fff" />
        <text x="64" y="90" fontSize="17" fontWeight="700" fill={INK} fontFamily="var(--font-fraunces), serif">
          {siteConfig.name}
        </text>

        <text x="30" y="132" fontSize="21" fontWeight="700" fill={INK} fontFamily="var(--font-fraunces), serif">
          Track your order
        </text>
        <text x="30" y="152" fontSize="12" fill={MUTED}>Order #2048 · 2 home cooks</text>

        {/* Animated delivery scene */}
        <HeroScene idPrefix="phone" nested={{ x: 26, y: 166, width: 248, height: 217 }} />

        {/* Order card */}
        <rect x="26" y="396" width="248" height="118" rx="18" fill="#fff6e5" />
        <text x="42" y="422" fontSize="12" fill={MUTED}>Arriving in</text>
        <text x="42" y="444" fontSize="20" fontWeight="700" fill={INK}>25 min</text>
        <text x="258" y="444" fontSize="16" fontWeight="700" fill={RED} textAnchor="end">
          £12.80
        </text>

        <circle cx="46" cy="470" r="4" fill="#16a34a" />
        <text x="58" y="474" fontSize="12" fontWeight="600" fill={INK}>Nani&apos;s Kitchen</text>
        <rect x="196" y="462" width="62" height="18" rx="9" fill="#dcfce7" />
        <text x="227" y="475" fontSize="10" fontWeight="600" fill="#166534" textAnchor="middle">On the way</text>

        <circle cx="46" cy="496" r="4" fill="#16a34a" />
        <text x="58" y="500" fontSize="12" fontWeight="600" fill={INK}>Pitha Bari</text>
        <rect x="196" y="488" width="62" height="18" rx="9" fill="#dcfce7" />
        <text x="227" y="501" fontSize="10" fontWeight="600" fill="#166534" textAnchor="middle">On the way</text>

        {/* Tab bar */}
        <line x1="14" y1="532" x2="286" y2="532" stroke="#f1e4e4" />
        {tabs.map((t) => (
          <g key={t.label} fill={t.active ? RED : "#b9a9a9"}>
            <rect x={t.x - 9} y="544" width="18" height="18" rx="5" fillOpacity={t.active ? 1 : 0.6} />
            <text x={t.x} y="576" fontSize="10" fontWeight={t.active ? 700 : 500} textAnchor="middle">
              {t.label}
            </text>
          </g>
        ))}
        <rect x="100" y="584" width="100" height="5" rx="2.5" fill={INK} />
      </g>

      {/* Dynamic Island */}
      <rect x="106" y="26" width="88" height="26" rx="13" fill="#000" />
      <circle cx="180" cy="39" r="4" fill="#1a1a2e" />
    </svg>
  );
}
