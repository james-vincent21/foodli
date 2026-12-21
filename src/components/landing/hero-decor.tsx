import { Carrot, Cherry, Coffee, Cookie, Croissant, EggFried, Pizza, Soup } from "lucide-react";
import type { CSSProperties } from "react";

/*
 * Kitchen details drawn for the hero background: a shelf of copper pots and spice jars, hanging
 * utensils, fresh ingredients on the counter and faint food doodles on the wall. All decorative.
 */

const WOOD = "#b97c48";
const WOOD_DARK = "#8f5a2f";
const COPPER = "#d07c43";
const COPPER_LIGHT = "#eca06a";
const COPPER_DARK = "#9c5226";
const LEAF = "#5a9e48";
const LEAF_DARK = "#3f7f34";
const TOMATO = "#e2392b";

/** Faint line doodles of food on the wall, at fixed spots. */
const doodles: { Icon: typeof Pizza; className: string; rotate: number }[] = [
  { Icon: Pizza, className: "left-[44%] top-[7%] size-10", rotate: -14 },
  { Icon: Croissant, className: "left-[5%] top-[52%] size-9 max-lg:hidden", rotate: 12 },
  { Icon: Coffee, className: "left-[60%] top-[64%] size-8 max-md:hidden", rotate: -8 },
  { Icon: Cherry, className: "right-[4%] top-[44%] size-8 max-lg:hidden", rotate: 16 },
  { Icon: Soup, className: "left-[38%] top-[30%] size-9 max-md:hidden", rotate: 8 },
  { Icon: EggFried, className: "right-[30%] top-[6%] size-9 max-lg:hidden", rotate: -10 },
  { Icon: Carrot, className: "right-[8%] top-[60%] size-9 max-md:right-[6%] max-md:top-[34%]", rotate: 24 },
  { Icon: Cookie, className: "left-[2%] top-[14%] size-8 max-md:left-auto max-md:right-[8%] max-md:top-[3%]", rotate: -18 },
];

export function HeroDecor() {
  return (
    <>
      {doodles.map(({ Icon, className, rotate }, i) => (
        <Icon
          key={i}
          aria-hidden
          strokeWidth={1.5}
          className={`hero-doodle absolute text-brand/15 ${className}`}
          style={{ "--rot": `${rotate}deg`, animationDelay: `${i * -1.3}s` } as CSSProperties}
        />
      ))}

      <PotShelf className="absolute right-[2%] top-[2%] hidden w-[30%] max-w-[26rem] lg:block" />
      <HangingTools className="absolute left-[1%] top-0 hidden w-24 min-[1400px]:block" />
      <CounterProduce className="absolute bottom-0 right-[1%] w-[64%] max-w-[22rem] md:w-[42%] lg:right-[3%] lg:w-[30%]" />
      <HerbSprig className="absolute bottom-3 left-[1%] hidden w-24 min-[1400px]:block" />
    </>
  );
}

/** A wooden shelf with two copper pots, three spice jars and a small potted herb. */
function PotShelf({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 420 170" className={className} aria-hidden>
      {/* Brackets and plank */}
      <path d="M60 150v18M360 150v18" stroke={WOOD_DARK} strokeWidth="8" strokeLinecap="round" />
      <rect x="0" y="140" width="420" height="14" rx="4" fill={WOOD} />
      <rect x="0" y="152" width="420" height="5" rx="2" fill={WOOD_DARK} opacity="0.6" />

      {/* Big copper pot */}
      <g>
        <rect x="18" y="72" width="104" height="10" rx="5" fill={COPPER_DARK} />
        <path d="M24 80h92v40a20 20 0 0 1-20 20H44a20 20 0 0 1-20-20Z" fill={COPPER} />
        <path d="M34 86h10v42a8 8 0 0 1-8-8Z" fill={COPPER_LIGHT} opacity="0.8" />
        <path d="M24 92h-12a6 6 0 0 0 0 12h12M116 92h12a6 6 0 0 1 0 12h-12" fill="none" stroke={COPPER_DARK} strokeWidth="5" />
        <path d="M58 72v-8a12 12 0 0 1 24 0v8" fill="none" stroke={COPPER_DARK} strokeWidth="5" />
      </g>

      {/* Spice jars: chilli, turmeric, lentils */}
      {[
        { x: 150, fill: "#d6402f", lid: "#8f2a1e" },
        { x: 192, fill: "#f2b21b", lid: WOOD_DARK },
        { x: 234, fill: "#e98a3c", lid: "#5b3a24" },
      ].map((jar) => (
        <g key={jar.x}>
          <rect x={jar.x} y="84" width="34" height="56" rx="8" fill="#fff" fillOpacity="0.7" stroke="#ead5bf" strokeWidth="2" />
          <rect x={jar.x + 4} y="104" width="26" height="32" rx="5" fill={jar.fill} />
          <circle cx={jar.x + 11} cy="112" r="1.6" fill="#fff" opacity="0.5" />
          <circle cx={jar.x + 20} cy="122" r="1.6" fill="#fff" opacity="0.5" />
          <rect x={jar.x - 2} y="76" width="38" height="10" rx="3" fill={jar.lid} />
          <rect x={jar.x + 6} y="92" width="6" height="40" rx="3" fill="#fff" opacity="0.45" />
        </g>
      ))}

      {/* Small copper saucepan */}
      <g>
        <path d="M282 100h64v24a16 16 0 0 1-16 16h-32a16 16 0 0 1-16-16Z" fill={COPPER} />
        <rect x="278" y="94" width="72" height="9" rx="4.5" fill={COPPER_DARK} />
        <path d="M290 106h7v28a6 6 0 0 1-7-6Z" fill={COPPER_LIGHT} opacity="0.8" />
        <path d="M350 102l36-10" stroke={COPPER_DARK} strokeWidth="7" strokeLinecap="round" />
      </g>

      {/* Herb pot */}
      <g>
        <path d="M384 112h28l-5 28h-18Z" fill="#c8693d" />
        <rect x="381" y="106" width="34" height="9" rx="3" fill="#a9532d" />
        <g fill={LEAF}>
          <ellipse cx="392" cy="88" rx="7" ry="16" transform="rotate(-28 392 88)" />
          <ellipse cx="404" cy="84" rx="7" ry="18" transform="rotate(14 404 84)" />
          <ellipse cx="398" cy="70" rx="6" ry="14" />
        </g>
        <path d="M398 106V72M398 98l-8-12M398 94l9-12" stroke={LEAF_DARK} strokeWidth="2" fill="none" />
      </g>
    </svg>
  );
}

/** A rail with a ladle, a whisk and a wooden spoon hanging from it. */
function HangingTools({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 230" className={className} aria-hidden>
      <rect x="0" y="16" width="100" height="6" rx="3" fill="#9a9a9a" />
      <circle cx="4" cy="19" r="5" fill="#7d7d7d" />
      <circle cx="96" cy="19" r="5" fill="#7d7d7d" />
      <g className="hero-sway" style={{ transformOrigin: "22px 22px" }}>
        <path d="M22 22v120" stroke="#b8b8b8" strokeWidth="5" strokeLinecap="round" />
        <path d="M8 142a14 14 0 0 0 28 0Z" fill="#c9c9c9" />
      </g>
      <g className="hero-sway" style={{ transformOrigin: "50px 22px", animationDelay: "-1.5s" }}>
        <path d="M50 22v90" stroke="#b8b8b8" strokeWidth="5" strokeLinecap="round" />
        <path d="M50 110c-14 20-14 54 0 64 14-10 14-44 0-64Z" fill="none" stroke="#c4c4c4" strokeWidth="2.5" />
        <path d="M50 110c-6 20-6 54 0 64 6-10 6-44 0-64Z" fill="none" stroke="#c4c4c4" strokeWidth="2.5" />
      </g>
      <g className="hero-sway" style={{ transformOrigin: "78px 22px", animationDelay: "-3s" }}>
        <path d="M78 22v100" stroke={WOOD} strokeWidth="6" strokeLinecap="round" />
        <ellipse cx="78" cy="136" rx="11" ry="17" fill={WOOD} />
        <ellipse cx="78" cy="134" rx="6" ry="10" fill={WOOD_DARK} opacity="0.35" />
      </g>
    </svg>
  );
}

/** Tomatoes, garlic, a green chilli, basil leaves and a bowl of flour on the counter. */
function CounterProduce({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 360 120" className={className} aria-hidden>
      <ellipse cx="180" cy="112" rx="176" ry="8" fill="#7a4a22" opacity="0.15" />

      {/* Flour bowl */}
      <g>
        <ellipse cx="292" cy="70" rx="56" ry="12" fill="#f4ede4" />
        <path d="M244 72c4 30 26 42 48 42s44-12 48-42Z" fill="#fff" />
        <path d="M244 72c4 30 26 42 48 42s44-12 48-42Z" fill={WOOD} opacity="0.12" />
        <path d="M256 70c10-16 26-22 36-22s28 6 38 22Z" fill="#fbf8f3" />
        <circle cx="282" cy="56" r="1.5" fill="#e8dccb" />
        <circle cx="300" cy="60" r="1.5" fill="#e8dccb" />
        <path d="M236 106c-8 2-12 6-6 8s18-2 14-6" fill="#fbf8f3" opacity="0.9" />
      </g>

      {/* Basil leaves */}
      <g fill={LEAF}>
        <path d="M168 104c-6-18 6-30 22-30-2 18-10 28-22 30Z" />
        <path d="M196 108c4-16 18-22 30-18-6 14-18 20-30 18Z" fill={LEAF_DARK} />
      </g>

      {/* Garlic */}
      <g>
        <path d="M128 106c-20 0-26-16-18-28 6-8 12-12 18-22 6 10 12 14 18 22 8 12 2 28-18 28Z" fill="#f7efe4" stroke="#e6d6c1" strokeWidth="2" />
        <path d="M128 60v44M118 72c-4 12-2 24 4 32M138 72c4 12 2 24-4 32" stroke="#e6d6c1" strokeWidth="2" fill="none" />
        <path d="M128 56c0-6 2-10 4-12" stroke="#c9b597" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* Green chilli */}
      <path d="M150 112c30 2 64-6 82-22" stroke={LEAF} strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M232 90c4-4 6-8 6-12" stroke={LEAF_DARK} strokeWidth="4" strokeLinecap="round" fill="none" />

      {/* Tomatoes */}
      {[
        { cx: 40, cy: 84, r: 26 },
        { cx: 86, cy: 92, r: 21 },
      ].map((t) => (
        <g key={t.cx}>
          <circle cx={t.cx} cy={t.cy} r={t.r} fill={TOMATO} />
          <ellipse cx={t.cx - t.r * 0.35} cy={t.cy - t.r * 0.35} rx={t.r * 0.22} ry={t.r * 0.14} fill="#fff" opacity="0.45" transform={`rotate(-30 ${t.cx} ${t.cy})`} />
          <path
            d={`M${t.cx} ${t.cy - t.r + 2}l-9-4 6 7-10 3 11 1-3 7 5-6 5 6-3-7 11-1-10-3 6-7Z`}
            fill={LEAF_DARK}
          />
        </g>
      ))}
    </svg>
  );
}

function HerbSprig({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 70" className={className} aria-hidden>
      <path d="M6 64c26-10 54-26 86-52" stroke={LEAF_DARK} strokeWidth="3" fill="none" strokeLinecap="round" />
      <g fill={LEAF}>
        <ellipse cx="30" cy="46" rx="6" ry="12" transform="rotate(50 30 46)" />
        <ellipse cx="40" cy="56" rx="6" ry="11" transform="rotate(-40 40 56)" />
        <ellipse cx="54" cy="32" rx="6" ry="12" transform="rotate(50 54 32)" />
        <ellipse cx="64" cy="42" rx="6" ry="11" transform="rotate(-40 64 42)" />
        <ellipse cx="80" cy="18" rx="5" ry="11" transform="rotate(50 80 18)" />
      </g>
    </svg>
  );
}
