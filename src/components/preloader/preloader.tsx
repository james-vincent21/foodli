"use client";

import { useEffect, useRef, useState } from "react";
import "./preloader.css";

/** Shortest time the preloader stays: long enough to see the burger built, short enough not to hold a ready page back. */
const MIN_MS = 2200;
/** Pause on the finished burger and wordmark before fading out. */
const HOLD_MS = 900;
const FADE_MS = 500;
/** If the page took this long to come alive, the CSS failsafe is already hiding the loader: skip the show. */
const LATE_MS = 3600;
/** Stop waiting for a slow page's load event after this long and finish the burger anyway. */
const MAX_WAIT_MS = 5000;
/** When each part comes in, as a share of the progress bar: the logo's plate, its fire, then the burger bottom to top. */
const LAYERS = [
  { key: "pan", at: 0.02 },
  { key: "fire", at: 0.14 },
  { key: "bun-bottom", at: 0.28 },
  { key: "patty", at: 0.42 },
  { key: "salad", at: 0.55 },
  { key: "sauce", at: 0.67 },
  { key: "bun-top", at: 0.8 },
] as const;

/** Set once the preloader has played: it shows on the first full load of the home page only. */
let played = false;

/**
 * Full-screen loader on the first full load of the home page. As the progress bar fills, the logo's plate
 * drops, its fire lights, a burger lands on it layer by layer (bun, patty, salad, sauce, top bun), the
 * flames rise above it like the logo's steam, and the "foodli" wordmark pops in. It is rendered on the
 * server so it covers the page before JavaScript runs; without JavaScript the finished scene shows at once.
 */
export function Preloader() {
  // Coming back to the home page in the same visit is instant: no loader again.
  const [stage, setStage] = useState<"loading" | "leaving" | "gone">(() => (played ? "gone" : "loading"));
  const skip = useRef(played);
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const percentRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (skip.current) return;
    played = true;
    const root = rootRef.current;
    if (performance.now() > LATE_MS) {
      const late = window.setTimeout(() => setStage("gone"), 0);
      return () => clearTimeout(late);
    }
    // From here layers wait for their turn (before this, or without JavaScript, the scene is whole),
    // and the script, not the CSS failsafe, decides when the loader leaves.
    root?.classList.add("is-building");
    const start = performance.now();
    let loaded = document.readyState === "complete";
    const onLoad = () => (loaded = true);
    window.addEventListener("load", onLoad);

    let progress = 0;
    let frame = 0;
    let timer = 0;

    const tick = (now: number) => {
      // Creep towards 90% while the page loads, finish once it has, never faster than MIN_MS.
      const target = loaded || now - start > MAX_WAIT_MS ? 1 : 0.9;
      const timeCap = Math.min(1, (now - start) / MIN_MS);
      progress = Math.min(target, timeCap, progress + Math.max((target - progress) * 0.2, 0.02));

      const percent = Math.round(progress * 100);
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
      if (percentRef.current) percentRef.current.textContent = `${percent}%`;
      root?.querySelector('[role="progressbar"]')?.setAttribute("aria-valuenow", String(percent));
      for (const layer of LAYERS) {
        if (progress >= layer.at) root?.querySelector(`[data-layer="${layer.key}"]`)?.classList.add("is-in");
      }

      if (progress >= 1) {
        root?.classList.add("is-done");
        timer = window.setTimeout(() => {
          setStage("leaving");
          timer = window.setTimeout(() => setStage("gone"), FADE_MS);
        }, HOLD_MS);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      window.removeEventListener("load", onLoad);
    };
  }, []);

  if (stage === "gone") return null;

  return (
    <div
      ref={rootRef}
      className="preloader fixed inset-0 z-[100] flex flex-col items-center justify-center gap-6 bg-white px-6"
      data-leaving={stage === "leaving" || undefined}
      aria-busy={stage === "loading"}
    >
      <div className="pointer-events-none absolute -right-40 -top-40 size-120 rounded-full bg-red-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 size-96 rounded-full bg-peach-soft blur-3xl" />

      <Stage />

      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed brand asset, shown before the app loads */}
      <img src="/brand/parts/wordmark.png" alt="foodli UK" width={1055} height={282} className="preloader-wordmark relative -mt-2 h-14 w-auto sm:h-16" />

      <div className="preloader-rise relative w-full max-w-xs [animation-delay:160ms]">
        <div
          role="progressbar"
          aria-label="Loading"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={0}
          className="h-2 overflow-hidden rounded-full bg-brand-tint"
        >
          <div
            ref={barRef}
            className="preloader-bar h-full origin-left rounded-full bg-brand"
            // Set via inline transform only: Tailwind's scale-x-* uses the separate `scale`
            // property, which would multiply with this and keep the bar at zero.
            style={{ transform: "scaleX(0)" }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-muted">Building your order…</span>
          <span ref={percentRef} className="font-display font-semibold tabular-nums text-brand">
            0%
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * The scene, in the logo's own pixels: the plate is the logo's pan (430×223 at 0,0); the burger is drawn
 * on a 260×230 grid and set onto the pan.
 */
function Stage() {
  return (
    <svg viewBox="-20 -260 470 500" className="relative w-64 overflow-visible sm:w-80" role="img" aria-label="A burger cooking on the foodli plate">
      <g data-layer="pan" className="burger-layer">
        <image href="/brand/parts/pan.png" x="0" y="0" width="430" height="223" />
      </g>

      {/* The logo's flames: lit on the plate, then lifted above the finished burger like steam. */}
      <g className="pl-fire-lift">
        <g data-layer="fire" className="burger-layer pl-fire">
          <image href="/brand/parts/flames.png" x="160" y="-95" width="106" height="203" />
        </g>
      </g>

      <g transform="translate(62 -128) scale(1.18)">
          <g data-layer="bun-bottom" className="burger-layer">
            <path d="M30 172h200a10 10 0 0 1 10 10v2a22 22 0 0 1-22 22H42a22 22 0 0 1-22-22v-2a10 10 0 0 1 10-10Z" fill="#e7a048" />
            <path d="M24 188a22 22 0 0 0 18 18h176a22 22 0 0 0 18-18Z" fill="#c9812f" opacity="0.55" />
            <rect x="30" y="172" width="200" height="8" rx="4" fill="#f6d39a" />
          </g>

          <g data-layer="patty" className="burger-layer">
            <rect x="22" y="142" width="216" height="34" rx="17" fill="#6a351d" />
            <rect x="22" y="142" width="216" height="12" rx="6" fill="#86472a" />
            <g fill="#4f2614" opacity="0.7">
              <circle cx="60" cy="162" r="2.5" /><circle cx="96" cy="166" r="2" /><circle cx="140" cy="160" r="2.5" />
              <circle cx="180" cy="167" r="2" /><circle cx="210" cy="160" r="2.5" /><circle cx="118" cy="170" r="1.8" />
            </g>
            <path d="M70 150h26M120 150h26M170 150h26" stroke="#a5603a" strokeWidth="3" strokeLinecap="round" />
          </g>

          <g data-layer="salad" className="burger-layer">
            {/* Tomato slices under a wave of lettuce */}
            <rect x="40" y="128" width="84" height="16" rx="8" fill="#e2392b" />
            <rect x="136" y="128" width="84" height="16" rx="8" fill="#e2392b" />
            <rect x="48" y="131" width="68" height="4" rx="2" fill="#f47a6c" />
            <rect x="144" y="131" width="68" height="4" rx="2" fill="#f47a6c" />
            <path
              d="M14 132c10-12 18 6 28-4s18 8 28-2 18 8 28-2 18 8 28-2 18 8 28-2 18 8 28-2 18 8 28-2 18 8 28 2 14 4 14 8c-6 6-14 2-20 6-8 6-16-2-24 2-8 6-16-2-24 2-8 6-16-2-24 2-8 6-16-2-24 2-8 6-16-2-24 2-8 6-16-2-24 2-8 6-16-2-24 2-8 6-18 0-24-6-4-4-4-10 2-14Z"
              fill="#5fb84a"
            />
            <path d="M30 128c8-4 14 4 22 0M90 126c8-4 14 4 22 0M150 126c8-4 14 4 22 0M200 128c8-4 14 4 20 0" stroke="#8fd170" strokeWidth="3" fill="none" strokeLinecap="round" />
          </g>

          <g data-layer="sauce" className="burger-layer">
            <path
              d="M34 118h192c6 0 8 6 4 10-6 6-12 2-16 8-3 5-2 14-8 14s-5-10-10-12c-8-3-16 4-26 2-8-2-10 10-18 10s-6-9-12-10c-10-2-18 4-28 2-8-2-10 12-18 12s-6-12-12-12c-10 0-16 4-26 0-8-3-14 6-20 2-6-4 0-12-6-16-6-3-8-10 4-10Z"
              fill="#f0bf2a"
            />
            <path d="M60 122c20 4 40-4 60 0s40-4 60 0 26 2 34 0" stroke="#d61d2e" strokeWidth="5" fill="none" strokeLinecap="round" />
          </g>

          <g data-layer="bun-top" className="burger-layer">
            <path d="M18 120c0-56 50-92 112-92s112 36 112 92a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8Z" fill="#eea24c" />
            <path d="M18 120a8 8 0 0 0 8 8h208a8 8 0 0 0 8-8c0-6-1-12-3-18-20 14-60 20-109 20s-89-6-109-20c-2 6-3 12-3 18Z" fill="#d2873a" opacity="0.6" />
            <path d="M62 56c18-14 42-20 64-20" stroke="#fbd398" strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.8" />
            <g fill="#fff6e6">
              {[[70, 70, -20], [100, 56, 10], [134, 50, -6], [166, 58, 18], [194, 74, -14], [86, 92, 12], [122, 80, -18], [156, 86, 8], [184, 100, -10], [58, 98, 20]].map(
                ([x, y, r]) => (
                  <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="6" ry="3.2" transform={`rotate(${r} ${x} ${y})`} />
                ),
              )}
            </g>
          </g>
      </g>
    </svg>
  );
}
