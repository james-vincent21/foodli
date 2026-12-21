import type { Metadata } from "next";
import { AccountSections } from "@/components/account/account-sections";
import { PageHeader } from "@/components/ui/bits";
import { requireDelivery } from "@/server/context";

export const metadata: Metadata = { title: "My account" };

export default async function DeliveryAccountPage() {
  const user = await requireDelivery();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My account" description="Your photo, name, mobile number and password." />
      <AccountSections user={user} />
    </div>
  );
}
