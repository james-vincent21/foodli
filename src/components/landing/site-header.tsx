import Link from "next/link";
import { UserMenu } from "@/components/auth/user-menu";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { CartButton } from "@/components/cart/cart-button";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Logo } from "@/components/ui/logo";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-white/85 backdrop-blur">
      <Container className="flex h-16 items-center justify-between gap-4">
        <Logo priority />
        <nav aria-label="Main" className="hidden items-center gap-8 whitespace-nowrap text-sm font-medium text-muted lg:flex">
          {siteConfig.nav.map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-brand">
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1.5">
          <CartButton />
          <NotificationBell />
          <UserMenu />
          <ButtonLink href="/search" size="sm" className="ml-1 whitespace-nowrap max-sm:hidden">
            Order now
          </ButtonLink>
        </div>
      </Container>
    </header>
  );
}
