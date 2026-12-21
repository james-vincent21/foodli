import Link from "next/link";
import type { ReactNode } from "react";
import { UserMenu } from "@/components/auth/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Logo } from "@/components/ui/logo";
import { MobileNav } from "./mobile-nav";
import { NavLinks, type NavItem } from "./nav-links";

/** Sidebar layout for the kitchen, admin and delivery dashboards. */
export function DashboardShell({ title, nav, children }: { title: string; nav: NavItem[]; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50/70">
      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <MobileNav title={title} nav={nav} />
            <Logo className="h-8 sm:h-10" priority />
            <span className="truncate rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold text-brand-deep">{title}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="hidden text-sm text-muted hover:text-brand sm:block">View site</Link>
            <NotificationBell />
            <UserMenu />
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-5 sm:px-5 sm:py-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-22 lg:block lg:h-fit">
          <NavLinks items={nav} />
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
