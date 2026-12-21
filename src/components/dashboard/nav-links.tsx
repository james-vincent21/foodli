"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ICONS, type NavIconName } from "@/components/ui/icons";
import { cn } from "@/lib/cn";

export type NavItem = { href: string; label: string; icon: NavIconName; exact?: boolean };

export function NavLinks({ items }: { items: NavItem[] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-col gap-1">
      {items.map((i) => {
        const active = i.exact ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition",
              active ? "bg-brand text-white" : "text-muted hover:bg-brand-soft hover:text-ink",
            )}
          >
            {(() => {
              const Icon = NAV_ICONS[i.icon];
              return <Icon aria-hidden className="size-4.5 shrink-0" strokeWidth={2} />;
            })()}
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
