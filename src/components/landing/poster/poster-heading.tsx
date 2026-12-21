import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { posterDisplay, posterScript } from "./fonts";
import "./poster.css";

/** Section heading in the hero's poster style: a script line above a big red title, with an optional link. */
export function PosterHeading({
  eyebrow,
  title,
  action,
  tone = "default",
  className,
}: {
  eyebrow?: string;
  title: string;
  action?: { href: string; label: string };
  /** "inverse" for red panels: white title, bright yellow script. */
  tone?: "default" | "inverse";
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-6 gap-y-4", className)}>
      <div className="pop-in-view">
        {eyebrow && <p className={cn("poster-script text-xl md:text-2xl", tone === "inverse" && "poster-script-inverse", posterScript.className)}>{eyebrow}</p>}
        <h2 className={cn("poster-title mt-1 text-4xl md:text-5xl", tone === "inverse" && "poster-title-inverse", posterDisplay.className)}>{title}</h2>
      </div>
      {action && (
        <Link
          href={action.href}
          className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-brand/20 bg-white px-5 py-2.5 text-sm font-semibold text-brand shadow-sm transition hover:border-brand hover:bg-brand hover:text-white"
        >
          {action.label}
          <ArrowRight aria-hidden className="size-4 transition group-hover:translate-x-0.5" />
        </Link>
      )}
    </div>
  );
}
