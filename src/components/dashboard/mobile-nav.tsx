"use client";

import { ExternalLink, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Logo } from "@/components/ui/logo";
import { NavLinks, type NavItem } from "./nav-links";

/** The dashboard menu on phones and tablets: a button in the header that slides the full menu in. */
export function MobileNav({ title, nav }: { title: string; nav: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const [lastPath, setLastPath] = useState(path);
  // Close after following a link.
  if (path !== lastPath) {
    setLastPath(path);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="-ml-1.5 grid size-10 place-items-center rounded-xl text-ink hover:bg-brand-soft lg:hidden"
      >
        <Menu className="size-5.5" aria-hidden />
      </button>
      {/* Rendered on <body>: the header's backdrop blur would otherwise trap a fixed drawer inside it. */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label={`${title} menu`}>
          <button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" />
          <div className="absolute inset-y-0 left-0 flex w-[82%] max-w-80 flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-4">
              <div className="flex items-center gap-2">
                <Logo className="h-8" />
                <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-semibold text-brand-deep">{title}</span>
              </div>
              <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="grid size-10 place-items-center rounded-xl hover:bg-brand-soft">
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <NavLinks items={nav} />
            </div>
            <Link href="/" className="flex items-center gap-2 border-t border-line px-6 py-4 text-sm font-medium text-muted hover:text-brand">
              <ExternalLink className="size-4" aria-hidden /> View site
            </Link>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
