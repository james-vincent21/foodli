import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import type { NavItem } from "@/components/dashboard/nav-links";
import { Skeleton } from "@/components/ui/bits";
import { requireAdmin } from "@/server/context";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin · foodli" }, robots: { index: false } };
export const instant = false;

const nav: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/admin/orders", label: "Orders", icon: "orders" },
  { href: "/admin/vendors", label: "Kitchens", icon: "chef" },
  { href: "/admin/delivery", label: "Delivery partner", icon: "delivery" },
  { href: "/admin/payouts", label: "Payouts", icon: "earnings" },
  { href: "/admin/promotions", label: "Promotions", icon: "promotions" },
  { href: "/admin/reviews", label: "Reviews", icon: "reviews" },
  { href: "/admin/zones", label: "Cities & zones", icon: "zones" },
  { href: "/admin/cuisines", label: "Cuisines", icon: "cuisines" },
  { href: "/admin/users", label: "Customers & staff", icon: "users" },
  { href: "/admin/admins", label: "Admins", icon: "admins" },
  { href: "/admin/notifications", label: "SMS & email log", icon: "mail" },
  { href: "/admin/settings", label: "Settings", icon: "settings" },
  { href: "/admin/account", label: "My account", icon: "account" },
];

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <DashboardShell title="Admin" nav={nav}>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Gate>{children}</Gate>
      </Suspense>
    </DashboardShell>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  await requireAdmin();
  return children;
}
