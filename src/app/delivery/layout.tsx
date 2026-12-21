import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/shell";
import { Skeleton } from "@/components/ui/bits";
import { requireDelivery } from "@/server/context";

export const metadata: Metadata = { title: "Deliveries", robots: { index: false } };
export const instant = false;

export default function DeliveryLayout({ children }: LayoutProps<"/delivery">) {
  return (
    <DashboardShell title="Delivery" nav={[
        { href: "/delivery", label: "Deliveries", icon: "delivery", exact: true },
        { href: "/delivery/account", label: "My account", icon: "account" },
      ]}>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Gate>{children}</Gate>
      </Suspense>
    </DashboardShell>
  );
}

async function Gate({ children }: { children: ReactNode }) {
  await requireDelivery();
  return children;
}
