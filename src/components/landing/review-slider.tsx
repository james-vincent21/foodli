"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Reviews that slide in one after another. A scroll-snap track, so it also swipes on touch screens;
 * it moves on its own every few seconds, and stops while hovered, focused or when motion is reduced.
 */
export function ReviewSlider({ children, interval = 4500 }: { children: ReactNode; interval?: number }) {
  const items = Children.toArray(children);
  const track = useRef<HTMLUListElement>(null);
  const paused = useRef(false);
  const [active, setActive] = useState(0);

  const goTo = useCallback((index: number) => {
    const el = track.current;
    if (!el) return;
    const n = el.children.length;
    const child = el.children[((index % n) + n) % n] as HTMLElement | undefined;
    if (child) el.scrollTo({ left: child.offsetLeft - (el.children[0] as HTMLElement).offsetLeft, behavior: "smooth" });
  }, []);

  // Which review is first in view.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => {
      const first = el.children[0] as HTMLElement | undefined;
      if (!first) return;
      const step = first.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
      setActive(Math.round(el.scrollLeft / step));
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Slide on by itself; back to the start after the last one.
  useEffect(() => {
    if (items.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => {
      const el = track.current;
      if (!el || paused.current || document.hidden) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      if (atEnd) el.scrollTo({ left: 0, behavior: "smooth" });
      else goTo(active + 1);
    }, interval);
    return () => window.clearInterval(timer);
  }, [active, goTo, interval, items.length]);

  const pause = () => (paused.current = true);
  const resume = () => (paused.current = false);

  return (
    <div onMouseEnter={pause} onMouseLeave={resume} onFocus={pause} onBlur={resume}>
      <ul
        ref={track}
        aria-label="Customer reviews"
        className="-mx-3 flex snap-x snap-mandatory gap-6 overflow-x-auto scroll-smooth px-3 pb-4 pt-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, i) => (
          <li
            key={i}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${items.length}`}
            className={cn("review-slide shrink-0 basis-full snap-start md:basis-[calc(50%-0.75rem)]", i === active && "is-active")}
          >
            {item}
          </li>
        ))}
      </ul>

      {items.length > 1 && (
        <div className="mt-4 flex items-center gap-4">
          <button type="button" onClick={() => goTo(active - 1)} aria-label="Previous review" className="grid size-11 place-items-center rounded-full bg-white text-brand shadow-sm ring-1 ring-line transition hover:bg-brand hover:text-white">
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          <div className="flex items-center gap-2">
            {items.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Show review ${i + 1}`}
                aria-current={i === active ? "true" : undefined}
                className={cn("h-2.5 rounded-full transition-all", i === active ? "w-7 bg-brand" : "w-2.5 bg-brand/20 hover:bg-brand/40")}
              />
            ))}
          </div>
          <button type="button" onClick={() => goTo(active + 1)} aria-label="Next review" className="grid size-11 place-items-center rounded-full bg-white text-brand shadow-sm ring-1 ring-line transition hover:bg-brand hover:text-white">
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
