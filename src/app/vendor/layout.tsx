import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import type { NavItem } from "@/components/dashboard/nav-links";
import { Pill, Skeleton } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { getMyVendor } from "@/server/context";

export const metadata: Metadata = { title: { default: "Kitchen dashboard", template: "%s · Kitchen · foodli" }, robots: { index: false } };
export const instant = false;

const nav: NavItem[] = [
  { href: "/vendor", label: "Overview", icon: "home", exact: true },
  { href: "/vendor/orders", label: "Orders", icon: "orders" },
  { href: "/vendor/menu", label: "Menu", icon: "menu" },
  { href: "/vendor/profile", label: "Kitchen profile", icon: "kitchen" },
  { href: "/vendor/earnings", label: "Earnings", icon: "earnings" },
  { href: "/vendor/promotions", label: "Promotions", icon: "promotions" },
  { href: "/vendor/reviews", label: "Reviews", icon: "reviews" },
  { href: "/vendor/account", label: "Account settings", icon: "account" },
];

export default function VendorLayout({ children }: LayoutProps<"/vendor">) {
  return (
    <DashboardShell title="Kitchen" nav={nav}>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Gate>{children}</Gate>
      </Suspense>
    </DashboardShell>
  );
}

/** Only approved kitchens see the dashboard; others see where their application stands. */
async function Gate({ children }: { children: ReactNode }) {
  const { vendor } = await getMyVendor();
  if (!vendor) redirect("/become-a-cook");
  if (vendor.status === "APPROVED") return children;

  const copy = {
    PENDING: { tone: "amber" as const, title: "Your application is being reviewed", body: "We check every kitchen before it goes live. We'll text and email you as soon as it's approved, usually within 2 working days." },
    REJECTED: { tone: "zinc" as const, title: "We couldn't approve your kitchen yet", body: "You can update your details and apply again." },
    SUSPENDED: { tone: "zinc" as const, title: "Your kitchen is suspended", body: "Your kitchen is hidden from customers. Contact the foodli team to resolve this." },
  }[vendor.status];

  return (
    <div className="card max-w-2xl p-8">
      <Pill tone={copy.tone}>{vendor.status.toLowerCase()}</Pill>
      <h1 className="mt-4 font-display text-2xl font-semibold">{copy.title}</h1>
      <p className="mt-2 text-muted">{copy.body}</p>
      {vendor.statusNote && <p className="mt-4 rounded-xl bg-brand-soft p-4 text-sm"><span className="font-semibold">Note from the team:</span> {vendor.statusNote}</p>}
      <dl className="mt-6 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">Kitchen</dt><dd className="font-medium">{vendor.kitchenName}</dd></div>
        <div><dt className="text-muted">City</dt><dd className="font-medium">{vendor.city.name}</dd></div>
      </dl>
      {vendor.status === "REJECTED" && <ButtonLink href="/become-a-cook" className="mt-6">Update and re-apply</ButtonLink>}
    </div>
  );
}
