import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { VendorProfileForm } from "@/components/vendor/profile-form";
import { cookBenefits } from "@/lib/landing-data";
import { getCurrentUser } from "@/server/auth";
import { db } from "@/server/db";
import { listCities, listCuisines } from "@/server/services/catalog";

export const metadata: Metadata = {
  title: "Become a home cook on foodli",
  description: "Sell your home-cooked food to customers near you. We handle payment and delivery.",
};

export default function BecomeACookPage() {
  return (
    <>
      <section className="bg-flame text-white">
        <Container className="grid gap-8 py-14 md:grid-cols-2 md:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-white/80">For home cooks</p>
            <h1 className="mt-2 font-display text-4xl font-bold tracking-tight md:text-5xl">Turn your kitchen into a small business.</h1>
            <p className="mt-4 text-white/90">Apply in 5 minutes. We approve every kitchen by hand, then you add your menu and start taking orders.</p>
          </div>
          <ul className="grid gap-2 text-sm">
            {cookBenefits.map((b) => (
              <li key={b} className="flex gap-3 rounded-2xl bg-white/10 p-3">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-xs font-bold text-brand"><Check aria-hidden className="size-3.5" strokeWidth={3} /></span>
                {b}
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <Container className="max-w-3xl py-12">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Apply />
        </Suspense>
      </Container>
    </>
  );
}

async function Apply() {
  await connection();
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="card p-8 text-center">
        <h2 className="font-display text-2xl font-semibold">First, sign in or create an account</h2>
        <p className="mt-2 text-muted">You’ll use the same account to manage your kitchen.</p>
        <ButtonLink href="/login?mode=signup&next=/become-a-cook" className="mt-6">Continue</ButtonLink>
      </div>
    );
  }
  const vendor = await db.vendor.findUnique({ where: { userId: user.id }, include: { cuisines: true, zones: true } });
  if (vendor && vendor.status !== "REJECTED") {
    return (
      <div className="card p-8 text-center">
        <h2 className="font-display text-2xl font-semibold">You already have a kitchen: {vendor.kitchenName}</h2>
        <Link href="/vendor" className="mt-4 inline-block font-semibold text-brand hover:underline">Go to your kitchen dashboard →</Link>
      </div>
    );
  }
  const [cities, cuisines] = await Promise.all([listCities(), listCuisines()]);
  return (
    <div className="card p-6 md:p-8">
      <h2 className="mb-6 font-display text-2xl font-semibold">{vendor ? "Update your application" : "Apply to sell on foodli"}</h2>
      <VendorProfileForm
        mode="apply"
        cities={cities}
        cuisines={cuisines}
        defaults={
          vendor
            ? { kitchenName: vendor.kitchenName, cookName: vendor.cookName, phone: vendor.phone, bio: vendor.bio, story: vendor.story, address: vendor.address, postcode: vendor.postcode ?? "", cityId: vendor.cityId, email: vendor.email ?? "", cuisineIds: vendor.cuisines.map((c) => c.cuisineId), zoneIds: vendor.zones.map((z) => z.zoneId) }
            : { cookName: user.name, phone: user.phoneNumber ?? "" }
        }
      />
    </div>
  );
}
