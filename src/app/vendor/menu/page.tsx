import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/bits";
import { MenuEditor } from "@/components/vendor/menu-editor";
import { localDay } from "@/lib/time";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { portionsUsed } from "@/server/services/catalog";
import { publicUrl } from "@/server/storage";

export const metadata: Metadata = { title: "Menu" };

export default async function VendorMenuPage() {
  const { vendor } = await getMyVendor();
  const [categories, items] = await Promise.all([
    db.menuCategory.findMany({ where: { vendorId: vendor!.id }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.menuItem.findMany({ where: { vendorId: vendor!.id, archived: false }, orderBy: { name: "asc" } }),
  ]);
  const used = await portionsUsed(items.map((i) => i.id), localDay(new Date()));
  return (
    <>
      <PageHeader
        title="Menu"
        description={<>Switch dishes on or off any time. Daily limits reset at midnight. <Link href={`/kitchens/${vendor!.slug}`} className="font-semibold text-brand hover:underline">View your page →</Link></>}
      />
      <MenuEditor
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        items={items.map((i) => ({
          id: i.id,
          name: i.name,
          description: i.description,
          price: i.price,
          image: publicUrl(i.image, 200),
          categoryId: i.categoryId,
          isAvailable: i.isAvailable,
          dailyLimit: i.dailyLimit,
          usedToday: used.get(i.id) ?? 0,
        }))}
      />
    </>
  );
}
