import { ChefHat, MapPin, Star, UtensilsCrossed } from "lucide-react";
import Image from "next/image";
import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";
import { stats } from "@/lib/landing-data";
import burger from "../../../public/hero/burger.png";
import { HeroDecor } from "./hero-decor";
import { posterDisplay as display, posterScript as script } from "./poster/fonts";
import { HeroScene } from "./hero-scene";
import { SearchBar } from "./search-bar";
import "./hero.css";


const statIcons = [ChefHat, UtensilsCrossed, Star];

/** Order of the pop-in: each element waits `step` beats. */
const beat = (step: number) => ({ "--beat": step }) as CSSProperties;

export function Hero() {
  return (
    <section className={cn("hero relative isolate overflow-hidden", display.variable, script.variable)}>
      <KitchenBackdrop />
      {/* Without JavaScript the preloader never leaves, so never hold the hero back. */}
      <noscript>
        <style>{".hero-anim{animation:none!important;opacity:1!important;transform:none!important}"}</style>
      </noscript>

      <div className="hero-grid relative mx-auto w-full max-w-6xl px-5 pb-24 pt-8 md:pb-28 md:pt-12">
        <div className="hero-copy">
          <p className="hero-anim hero-rise inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-ink shadow-sm ring-1 ring-brand/10 backdrop-blur" style={beat(0)}>
            <MapPin aria-hidden className="size-4 text-brand" /> Great food near you
          </p>

          <h1 className="hero-title mt-5" aria-label="Food from real home kitchens, delivered.">
            <span aria-hidden className="block">
              <Word beat={1}>Food</Word> <Word beat={2}>from</Word>
            </span>
            <span aria-hidden className="block">
              <Word beat={3}>real</Word> <Word beat={4}>home</Word>
            </span>
            <span aria-hidden className="block">
              <Word beat={5}>kitchens,</Word>
            </span>
            <span aria-hidden className="hero-script hero-anim hero-pop-big" style={beat(6.5)}>
              delivered.
            </span>
          </h1>

          <p className="hero-anim hero-rise mt-4 max-w-md font-display text-base font-medium italic leading-relaxed text-ink/90 sm:text-lg" style={beat(8)}>
            Order from local home cooks in one checkout. Pay once, then track every dish from their kitchen to your door.
          </p>
        </div>

        <div className="hero-burger relative mx-auto w-full max-w-sm md:max-w-none">
          <div className="hero-anim hero-pop-burger relative" style={beat(4)}>
            <TornPaper />
            <Burst />
            <div className="hero-float relative px-[11%] pb-[9%] pt-[12%]">
              <Image
                src={burger}
                alt="A stacked cheeseburger with lettuce, tomato and melted cheese"
                sizes="(min-width: 1024px) 420px, (min-width: 768px) 45vw, 90vw"
                priority
                className="h-auto w-full drop-shadow-[0_24px_28px_rgba(80,30,10,0.28)]"
              />
            </div>
            <span className="hero-sticker hero-anim hero-pop-sticker" style={beat(9)} aria-hidden>
              Smashed
              <br />
              fresh
            </span>
            <Squiggle />
          </div>
        </div>

        <div className="hero-search hero-anim hero-rise relative z-10" style={beat(9)}>
          <SearchBar />
        </div>

        <dl className="hero-stats grid grid-cols-3 gap-3 sm:flex sm:flex-wrap sm:items-center sm:gap-y-4">
          {stats.map((s, i) => {
            const Icon = statIcons[i] ?? Star;
            return (
              <div key={s.label} className="hero-anim hero-rise flex flex-col gap-2 border-brand/15 sm:flex-row sm:items-center sm:gap-3 sm:pr-6 sm:not-last:mr-6 sm:not-last:border-r" style={beat(10 + i * 0.6)}>
                <Icon aria-hidden className="size-7 shrink-0 text-brand sm:size-8" strokeWidth={1.75} />
                <div>
                  <dt className="font-display text-2xl font-bold leading-none text-ink">{s.value}</dt>
                  <dd className="mt-1 text-sm text-ink/75">{s.label}</dd>
                </div>
              </div>
            );
          })}
        </dl>

        <div className="hero-scene-card hero-anim hero-slide" style={beat(3)}>
          <div className="rounded-[2.75rem] bg-white/45 p-2.5 shadow-2xl shadow-red-950/15 ring-1 ring-white/80 backdrop-blur-md">
            <HeroScene />
          </div>
        </div>
      </div>
    </section>
  );
}

function Word({ beat: step, children }: { beat: number; children: string }) {
  return (
    <span className="hero-anim hero-pop inline-block" style={beat(step)}>
      {children}
    </span>
  );
}

/** A warm, softly lit kitchen drawn in colour: tiled wall, window light, a wooden counter and kitchen details. */
function KitchenBackdrop() {
  return (
    <div aria-hidden className="hero-backdrop pointer-events-none absolute inset-0 -z-10">
      <div className="hero-tiles absolute inset-0" />
      <div className="absolute -left-32 -top-40 size-[36rem] rounded-full bg-white/80 blur-3xl" />
      <div className="absolute -right-24 top-10 size-[30rem] rounded-full bg-peach/35 blur-3xl" />
      <div className="hero-counter absolute inset-x-0 bottom-0 h-16 md:h-20" />
      <HeroDecor />
    </div>
  );
}

function TornPaper() {
  return (
    <svg viewBox="0 0 400 360" className="absolute -inset-x-[2%] inset-y-[2%] size-[104%] drop-shadow-[0_14px_22px_rgba(120,60,20,0.22)]" aria-hidden>
      <path
        fill="#fffaf2"
        d="M38 52 62 30l18 14 24-26 16 18 30-20 14 16 34-18 12 20 28-16 16 22 30-14 10 24 32-8-4 28 30 10-18 26 26 18-24 20 22 26-26 14 18 30-30 8 12 30-32 4 6 30-34-6-8 30-28-18-20 26-24-22-26 20-16-26-32 12-6-30-32 2 10-30-28-12 20-22-26-22 24-16-20-28 30-8-14-30 32 2-2-30 30 8Z"
      />
    </svg>
  );
}

/** Three red dashes bursting from the top of the burger. */
function Burst() {
  return (
    <svg viewBox="0 0 80 60" className="hero-anim hero-pop absolute left-[18%] top-[-6%] w-[18%]" style={beat(8.5)} aria-hidden>
      <g stroke="#d61d2e" strokeWidth="7" strokeLinecap="round">
        <path d="M12 40 4 22" />
        <path d="M38 34V8" />
        <path d="M62 40l12-16" />
      </g>
    </svg>
  );
}

function Squiggle() {
  return (
    <svg viewBox="0 0 160 50" className="absolute bottom-[2%] right-[-2%] w-[38%]" aria-hidden>
      <path
        className="hero-anim hero-draw"
        style={beat(10)}
        pathLength={1}
        d="M6 30c30-20 60-24 88-14 18 6 10 22-6 18-14-4 4-22 30-22 14 0 26 4 36 10"
        fill="none"
        stroke="#d61d2e"
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}
