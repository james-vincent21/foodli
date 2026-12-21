import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";
import logo from "../../../public/brand/logo.png";
import logoWhite from "../../../public/brand/logo-white.png";

/**
 * The foodli UK logo (red wordmark with a steaming pan, spoon and fork "oo", and a "UK" badge built in). All white ("inverse") on
 * red backgrounds. Height is set by className (default h-12); width follows the image.
 */
export function Logo({
  tone = "default",
  className,
  href = "/",
  priority,
}: {
  tone?: "default" | "inverse";
  className?: string;
  href?: string | null;
  priority?: boolean;
}) {
  const img = (
    <Image
      src={tone === "inverse" ? logoWhite : logo}
      alt={`${siteConfig.name} UK`}
      loading={priority ? "eager" : undefined}
      fetchPriority={priority ? "high" : undefined}
      className="h-full w-auto"
      sizes="200px"
    />
  );
  const classes = cn("flex h-12 shrink-0 items-center", className);
  return href === null ? <span className={classes}>{img}</span> : <Link href={href} aria-label={`${siteConfig.name} UK home`} className={classes}>{img}</Link>;
}
