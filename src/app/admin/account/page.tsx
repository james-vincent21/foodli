import type { Metadata } from "next";
import { AccountSections } from "@/components/account/account-sections";
import { PageHeader } from "@/components/ui/bits";
import { requireAdmin } from "@/server/context";

export const metadata: Metadata = { title: "My account" };

export default async function AdminAccountPage() {
  const user = await requireAdmin();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="My account" description="Your photo, name, mobile number and password." />
      <AccountSections user={user} />
    </div>
  );
}
