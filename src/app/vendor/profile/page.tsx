import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui/bits";
import { DishPhoto } from "@/components/vendor/dish-photo";
import { formatMoney } from "@/lib/money";
import { db } from "@/server/db";
import { VendorProfileForm } from "@/components/vendor/profile-form";
import { getMyVendor } from "@/server/context";
import { listCities, listCuisines } from "@/server/services/catalog";
import { publicUrl } from "@/server/storage";
import { CookingPot } from "lucide-react";

export const metadata: Metadata = { title: "Kitchen profile" };

export default async function VendorProfilePage() {
  const { vendor } = await getMyVendor();
  const v = vendor!;
  const [cities, cuisines, dishes] = await Promise.all([
    listCities(),
    listCuisines(),
    db.menuItem.findMany({ where: { vendorId: v.id, archived: false }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, price: true, image: true } }),
  ]);
  return (
    <>
      <PageHeader
        title="Kitchen profile"
        description={<>What customers see on <Link href={`/kitchens/${v.slug}`} className="font-semibold text-brand hover:underline">your kitchen page</Link>.</>}
      />
      <div className="card p-6">
        <VendorProfileForm
          mode="edit"
          cities={cities}
          cuisines={cuisines}
          defaults={{
            kitchenName: v.kitchenName,
            cookName: v.cookName,
            phone: v.phone,
            bio: v.bio,
            story: v.story,
            address: v.address,
            postcode: v.postcode ?? "",
            cityId: v.cityId,
            email: v.email ?? "",
            cuisineIds: v.cuisines.map((c) => c.cuisineId),
            zoneIds: v.zones.map((z) => z.zoneId),
            coverImage: publicUrl(v.coverImage, 800),
            photos: v.photos.map((p) => ({ stored: p, url: publicUrl(p, 300)! })),
          }}
        />
      </div>

      <section className="card mt-6 p-6">
        <h2 className="font-display text-lg font-semibold">Dish photos</h2>
        <p className="mt-1 text-sm text-muted">Tap a dish to add or change its photo. Clear, bright photos sell more. Edit prices and details in the <Link href="/vendor/menu" className="font-semibold text-brand hover:underline">menu</Link>.</p>
        {dishes.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No dishes yet" icon={CookingPot}>
              <Link href="/vendor/menu" className="font-semibold text-brand hover:underline">Add your first dish</Link>
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {dishes.map((d) => (
              <li key={d.id}>
                <DishPhoto itemId={d.id} image={publicUrl(d.image, 400)} name={d.name} size="lg" />
                <p className="mt-2 truncate text-sm font-semibold">{d.name}</p>
                <p className="text-xs text-muted">{formatMoney(d.price)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
