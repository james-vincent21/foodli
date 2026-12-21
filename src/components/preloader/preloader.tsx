"use client";

import { useEffect, useRef, useState } from "react";
import { HeroScene } from "@/components/landing/hero-scene";
import { Logo } from "@/components/ui/logo";
import "./preloader.css";

/** Shortest time the preloader stays: a short beat, so it never holds a ready page back for long. */
const MIN_MS = 700;
/** Pause on "Delivered" before fading out. */
const HOLD_MS = 150;
const FADE_MS = 500;
/** The hero scene loops every 9s; this point in the loop shows "Delivered". */
const SCENE_CYCLE_MS = 9000;
const SCENE_DELIVERED_MS = 8200;

/** Set once the preloader has played: it shows on the first full load of the home page only. */
let played = false;

/**
 * Full-screen loader on the first full load of the home page. It is rendered on the server so it covers the page
 * before JavaScript runs, and the hero scene is driven by the progress bar: the 9s story
 * animations are paused and moved to the matching moment on every frame.
 */
export function Preloader() {
  // Coming back to the home page in the same visit is instant: no loader again.
  const [stage, setStage] = useState<"loading" | "leaving" | "gone">(() => (played ? "gone" : "loading"));
  const skip = useRef(played);
  const rootRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const percentRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (skip.current) return;
    played = true;
    const start = performance.now();
    let loaded = document.readyState === "complete";
    const onLoad = () => (loaded = true);
    window.addEventListener("load", onLoad);

    const story =
      sceneRef.current
        ?.querySelector("svg")
        ?.getAnimations({ subtree: true })
        .filter((a) => a.effect?.getTiming().duration === SCENE_CYCLE_MS) ?? [];
    story.forEach((a) => a.pause());

    let progress = 0;
    let frame = 0;
    let timer = 0;

    const tick = (now: number) => {
      // Creep towards 90% while the page loads, finish once it has, never faster than MIN_MS.
      const target = loaded ? 1 : 0.9;
      const timeCap = Math.min(1, (now - start) / MIN_MS);
      progress = Math.min(target, timeCap, progress + Math.max((target - progress) * 0.2, 0.02));

      const percent = Math.round(progress * 100);
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress})`;
      if (percentRef.current) percentRef.current.textContent = `${percent}%`;
      rootRef.current?.querySelector('[role="progressbar"]')?.setAttribute("aria-valuenow", String(percent));
      story.forEach((a) => (a.currentTime = progress * SCENE_DELIVERED_MS));

      if (progress >= 1) {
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
      className="preloader fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-white px-6"
      data-leaving={stage === "leaving" || undefined}
      aria-busy={stage === "loading"}
    >
      <div className="pointer-events-none absolute -right-40 -top-40 size-120 rounded-full bg-red-100/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 size-96 rounded-full bg-red-50 blur-3xl" />

      <Logo className="preloader-rise relative" />

      <div ref={sceneRef} className="preloader-rise relative w-full max-w-md [animation-delay:80ms]">
        <HeroScene idPrefix="preloader" className="drop-shadow-xl" />
      </div>

      <div className="preloader-rise relative w-full max-w-md [animation-delay:160ms]">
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
          <span className="text-muted">Getting your kitchen ready…</span>
          <span ref={percentRef} className="font-display font-semibold tabular-nums text-brand">
            0%
          </span>
        </div>
      </div>
    </div>
  );
}
