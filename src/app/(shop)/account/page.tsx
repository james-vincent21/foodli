import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { AddressList } from "@/components/account/address-list";
import { AccountSections } from "@/components/account/account-sections";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { UserAvatar } from "@/components/auth/user-avatar";
import { Pill, Skeleton } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { isPlaceholderEmail } from "@/server/notifications";
import { listAddresses } from "@/server/services/addresses";
import { listCities } from "@/server/services/catalog";
import { publicUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Your account", robots: { index: false } };

export default function AccountPage({ searchParams }: PageProps<"/account">) {
  return (
    <Container className="max-w-3xl py-10">
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Account searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Account({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  await connection();
  // The proxy only checks that a cookie exists; this verifies it.
  const user = await requireUser("/account");
  const [addresses, cities, vendor] = await Promise.all([
    listAddresses(user.id),
    listCities(),
    db.vendor.findUnique({ where: { userId: user.id }, select: { status: true, kitchenName: true } }),
  ]);

  return (
    <div className="space-y-6">
      {sp.denied && <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">That page is for a different kind of account.</p>}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <UserAvatar name={user.name} image={publicUrl(user.image, 160)} className="size-14 text-lg" />
          <div>
            <h1 className="font-display text-2xl font-semibold">{user.name}</h1>
            <p className="text-sm text-muted">{isPlaceholderEmail(user.email) ? "Signed in with mobile number" : user.email}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/orders" variant="outline">My orders</ButtonLink>
          {user.role === "ADMIN" && <ButtonLink href="/admin">Admin panel</ButtonLink>}
          {user.role === "VENDOR" && <ButtonLink href="/vendor">Kitchen dashboard</ButtonLink>}
          {user.role === "DELIVERY" && <ButtonLink href="/delivery">Deliveries</ButtonLink>}
          <SignOutButton />
        </div>
      </div>

      <section className="card p-6">
        <h2 className="font-display text-lg font-semibold">Your kitchen</h2>
        {vendor ? (
          <p className="mt-2 flex flex-wrap items-center gap-3 text-sm">
            {vendor.kitchenName}
            <Pill tone={vendor.status === "APPROVED" ? "green" : vendor.status === "PENDING" ? "amber" : "zinc"}>{vendor.status.toLowerCase()}</Pill>
            <Link href="/vendor" className="font-semibold text-brand hover:underline">Open kitchen dashboard →</Link>
          </p>
        ) : (
          <p className="mt-2 text-sm text-muted">
            Love cooking? <Link href="/become-a-cook" className="font-semibold text-brand hover:underline">Open your home kitchen on foodli</Link>.
          </p>
        )}
      </section>

      <AccountSections user={user} />

      <section className="card p-6">
        <h2 className="mb-4 font-display text-lg font-semibold">Saved addresses</h2>
        <AddressList
          addresses={addresses}
          cities={cities.map((c) => ({ id: c.id, name: c.name, zones: c.zones.map((z) => ({ id: z.id, name: z.name, deliveryFee: z.deliveryFee })) }))}
          defaults={{ recipient: user.name, phone: user.phoneNumber ?? undefined }}
        />
      </section>
    </div>
  );
}
