"use client";

import { Bike, LayoutDashboard, LogOut, ReceiptText, Store, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ButtonLink } from "@/components/ui/button";
import { signOut, useSession } from "@/lib/auth/client";
import { UserAvatar } from "./user-avatar";

/** Header auth slot. Runs on the client so public pages stay static. */
export function UserMenu() {
  const { data: session, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  if (isPending) return <span className="size-10 animate-pulse rounded-full bg-brand-tint" aria-hidden />;

  if (!session) {
    return (
      <ButtonLink href="/login" variant="ghost" size="lg" className="whitespace-nowrap max-sm:px-4">
        Sign in
      </ButtonLink>
    );
  }

  const role = (session.user as { role?: string }).role;
  const links = [
    ...(role === "ADMIN" ? [{ href: "/admin", label: "Admin panel", Icon: LayoutDashboard }, { href: "/delivery", label: "Deliveries", Icon: Bike }] : []),
    ...(role === "VENDOR" ? [{ href: "/vendor", label: "Kitchen dashboard", Icon: Store }] : []),
    ...(role === "DELIVERY" ? [{ href: "/delivery", label: "Deliveries", Icon: Bike }] : []),
    { href: "/orders", label: "My orders", Icon: ReceiptText },
    { href: "/account", label: "Edit profile", Icon: UserRound },
  ];

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Your account"
        className="rounded-full focus-visible:outline-2 focus-visible:outline-brand"
      >
        <UserAvatar name={session.user.name} image={session.user.image} className="size-10" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-13 z-40 w-60 overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-xl shadow-black/5">
          <p className="truncate px-4 pb-2 pt-1 text-sm font-semibold">{session.user.name}</p>
          {links.map((l) => (
            <Link key={l.href + l.label} role="menuitem" href={l.href} onClick={() => setOpen(false)} className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-brand-soft">
              <l.Icon aria-hidden className="size-4 text-muted" />
              {l.label}
            </Link>
          ))}
          <button
            role="menuitem"
            type="button"
            onClick={async () => {
              await signOut();
              setOpen(false);
              router.push("/");
              router.refresh();
            }}
            className="mt-1 flex w-full items-center gap-3 border-t border-line px-4 py-2.5 text-left text-sm text-muted hover:bg-brand-soft"
          >
            <LogOut aria-hidden className="size-4" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
