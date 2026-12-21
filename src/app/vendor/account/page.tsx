import type { Metadata } from "next";
import { AccountSections } from "@/components/account/account-sections";
import { PageHeader } from "@/components/ui/bits";
import { getMyVendor } from "@/server/context";

export const metadata: Metadata = { title: "Account settings" };

export default async function VendorAccountPage() {
  const { user } = await getMyVendor();
  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title="Account settings" description="Your own photo, name, mobile number and password. Kitchen photos and details are under Kitchen profile." />
      <AccountSections user={user} />
    </div>
  );
}
