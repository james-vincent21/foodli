import { cn } from "@/lib/cn";
import "./hero-scene.css";

const RED = "#eb1531";
const RED_DARK = "#8e0d22";
const RED_SOFT = "#ffe1e4";
const ORANGE = "#fe7d02";
const YELLOW = "#feca04";
const INK = "#1c1212";

/** Animated hero illustration: food is cooked, packed, ridden over and delivered. */
type Props = {
  className?: string;
  idPrefix?: string;
  /** Position and size when placed inside another SVG (e.g. the phone mockup). */
  nested?: { x: number; y: number; width: number; height: number };
};

export function HeroScene({ className, idPrefix = "hero", nested }: Props) {
  const titleId = `${idPrefix}-scene-title`;
  const clipId = `${idPrefix}-scene-clip`;
  return (
    <svg
      viewBox="0 0 480 420"
      {...nested}
      className={cn("hs-scene", !nested && "h-auto w-full", className)}
      role="img"
      aria-labelledby={titleId}
    >
      <title id={titleId}>
        A home cook&apos;s meal is cooked, packed and delivered by scooter to a customer&apos;s home
      </title>
      <defs>
        <clipPath id={clipId}>
          <rect width="480" height="420" rx="36" />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        {/* Backdrop */}
        <rect width="480" height="420" fill="#fff8ef" />
        <circle cx="410" cy="96" r="38" fill={YELLOW} opacity=".55" />
        <g fill="#ffffff">
          <rect x="248" y="74" width="74" height="18" rx="9" />
          <rect x="268" y="62" width="40" height="18" rx="9" />
          <rect x="330" y="132" width="56" height="14" rx="7" />
        </g>

        {/* Ground and road */}
        <rect y="332" width="480" height="10" fill="#ffc7ce" />
        <rect y="342" width="480" height="44" fill="#2b1b1b" />
        <line x1="0" y1="364" x2="480" y2="364" stroke="#ffffff" strokeOpacity=".7" strokeWidth="3" strokeDasharray="18 14" />
        <rect y="386" width="480" height="34" fill="#ffe7cf" />

        {/* Kitchen: stove */}
        <rect x="48" y="224" width="166" height="12" rx="6" fill="#3b2626" />
        <rect x="56" y="234" width="150" height="98" rx="8" fill={INK} />
        <g fill="#5b4646">
          <circle cx="92" cy="250" r="6" />
          <circle cx="131" cy="250" r="6" />
          <circle cx="170" cy="250" r="6" />
        </g>
        <rect x="72" y="266" width="118" height="54" rx="6" fill="#3b2626" />
        <rect x="104" y="274" width="54" height="5" rx="2.5" fill="#6b5555" />

        {/* Cooking phase: flames, steam, rattling lid */}
        <g className="hs-cooking-phase">
          <g fill={ORANGE}>
            <path className="hs-flame" d="M106 224c-6-5-5-11 0-15 5 4 6 10 0 15z" />
            <path className="hs-flame" d="M131 224c-6-5-5-11 0-15 5 4 6 10 0 15z" />
            <path className="hs-flame" d="M156 224c-6-5-5-11 0-15 5 4 6 10 0 15z" />
          </g>
          <g fill="none" stroke="#ffc48a" strokeWidth="5" strokeLinecap="round">
            <path className="hs-steam" d="M110 136c-7-8 7-14 0-22s7-14 0-22" />
            <path className="hs-steam" d="M131 132c-7-8 7-14 0-22s7-14 0-22" />
            <path className="hs-steam" d="M152 136c-7-8 7-14 0-22s7-14 0-22" />
          </g>
        </g>

        {/* Pot */}
        <rect x="72" y="176" width="16" height="8" rx="4" fill={RED_DARK} />
        <rect x="174" y="176" width="16" height="8" rx="4" fill={RED_DARK} />
        <path d="M86 166h90v42a12 12 0 0 1-12 12h-66a12 12 0 0 1-12-12z" fill={RED} />
        <rect x="96" y="176" width="7" height="30" rx="3.5" fill="#ffffff" opacity=".3" />
        <g className="hs-lid">
          <path d="M80 167c14-18 88-18 102 0z" fill={ORANGE} />
          <rect x="123" y="146" width="16" height="8" rx="4" fill={RED_DARK} />
        </g>

        {/* Ready: packed bag with a tick */}
        <g className="hs-ready-bag">
          <path d="M119 94q12-18 24 0" fill="none" stroke={RED} strokeWidth="4" strokeLinecap="round" />
          <rect x="106" y="92" width="50" height="50" rx="7" fill="#ffffff" stroke={RED} strokeWidth="3" />
          <circle cx="131" cy="117" r="10" fill={RED} />
          <circle cx="158" cy="92" r="12" fill={RED_DARK} />
          <path d="M152 92l4 4 8-8" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* House */}
        <rect x="430" y="198" width="12" height="30" fill={RED_DARK} />
        <rect x="360" y="236" width="90" height="98" fill="#ffffff" stroke="#ffc7ce" strokeWidth="2" />
        <path d="M346 242 404 190l58 52z" fill={RED} />
        <rect x="392" y="282" width="26" height="52" rx="4" fill={RED_DARK} />
        <circle cx="413" cy="310" r="2" fill="#ffc7ce" />
        <rect x="370" y="254" width="18" height="18" rx="3" fill={RED_SOFT} />
        <rect x="422" y="254" width="18" height="18" rx="3" fill={RED_SOFT} />
        <g className="hs-window-light" fill="#feca04">
          <rect x="370" y="254" width="18" height="18" rx="3" />
          <rect x="422" y="254" width="18" height="18" rx="3" />
        </g>

        {/* Delivered badge */}
        <g className="hs-delivered">
          <rect x="346" y="140" width="116" height="34" rx="17" fill={RED} />
          <path d="M362 157l4 4 8-8" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <text x="380" y="162" fill="#ffffff" fontSize="14" fontWeight="700" fontFamily="inherit">
            Delivered
          </text>
        </g>

        {/* Scooter with rider */}
        <g className="hs-scooter">
          <g stroke="#ffc48a" strokeWidth="3" strokeLinecap="round" className="hs-speed">
            <line x1="-14" y1="306" x2="4" y2="306" />
            <line x1="-24" y1="322" x2="0" y2="322" />
            <line x1="-12" y1="338" x2="8" y2="338" />
          </g>
          <g className="hs-ride">
            {/* Delivery box: only carried after pickup */}
            <g className="hs-cargo">
              <rect x="12" y="288" width="36" height="32" rx="5" fill={RED} stroke="#ffffff" strokeWidth="2" />
              <circle cx="30" cy="304" r="6" fill="#ffffff" />
            </g>
            {/* Rider */}
            <path d="M60 316 70 288" stroke={INK} strokeWidth="12" strokeLinecap="round" />
            <path d="M68 294 100 304" stroke={INK} strokeWidth="6" strokeLinecap="round" />
            <path d="M58 318 84 334" stroke="#3b2626" strokeWidth="8" strokeLinecap="round" />
            <circle cx="72" cy="276" r="10" fill="#f2c9a0" />
            <path d="M61 277a11 11 0 0 1 22 0z" fill={RED} />
            {/* Body */}
            <path d="M28 346q0-24 26-24h14v24z" fill={RED} />
            <rect x="40" y="316" width="30" height="7" rx="3.5" fill={INK} />
            <rect x="34" y="336" width="66" height="10" rx="5" fill={RED} />
            <path d="M94 342 106 302" stroke={RED_DARK} strokeWidth="6" strokeLinecap="round" />
            <path d="M100 302h14" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            <circle cx="110" cy="312" r="4" fill="#feca04" />
            {/* Wheels */}
            <circle cx="42" cy="354" r="12" fill={INK} />
            <circle cx="42" cy="354" r="4" fill="#ffc7ce" />
            <circle cx="104" cy="354" r="12" fill={INK} />
            <circle cx="104" cy="354" r="4" fill="#ffc7ce" />
          </g>
        </g>

        {/* Order status pill */}
        <rect x="24" y="24" width="196" height="40" rx="20" fill="#ffffff" stroke="#ffc7ce" />
        <circle cx="46" cy="44" r="5" fill={RED} className="hs-pulse" />
        <g fontSize="15" fontWeight="600" fill={INK} fontFamily="inherit">
          <text x="60" y="49" className={cn("hs-status", "hs-status-cooking")}>Cooking your order…</text>
          <text x="60" y="49" className={cn("hs-status", "hs-status-ready")}>Packed and ready</text>
          <text x="60" y="49" className={cn("hs-status", "hs-status-riding")}>On the way to you</text>
          <text x="60" y="49" className={cn("hs-status", "hs-status-delivered")}>Delivered. Enjoy!</text>
        </g>
      </g>
    </svg>
  );
}
