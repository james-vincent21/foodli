import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { localDay } from "@/lib/time";
import { db } from "@/server/db";
import { publicUrl } from "@/server/storage";

export async function listCities() {
  return db.city.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { zones: { where: { active: true }, orderBy: { name: "asc" } } },
  });
}

export async function listCuisines() {
  return db.cuisine.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}

const cardInclude = {
  city: true,
  cuisines: { include: { cuisine: true } },
  zones: { include: { zone: true }, take: 1 },
  // Cheapest first: the first one gives "From £x"; the photos among them decorate the card.
  items: { where: { archived: false, isAvailable: true }, select: { name: true, price: true, image: true }, orderBy: { price: "asc" }, take: 12 },
} satisfies Prisma.VendorInclude;

type CardVendor = Prisma.VendorGetPayload<{ include: typeof cardInclude }>;

export type VendorCard = ReturnType<typeof toCard>;

function toCard(v: CardVendor) {
  const cuisines = v.cuisines.map((c) => c.cuisine);
  const dishesWithPhotos = v.items.filter((i) => i.image);
  // The card's big picture: the cover, else a kitchen photo, else a dish photo.
  const cover = v.coverImage ?? v.photos[0] ?? dishesWithPhotos[0]?.image ?? null;
  return {
    id: v.id,
    slug: v.slug,
    kitchenName: v.kitchenName,
    cookName: v.cookName,
    bio: v.bio,
    cityName: v.city.name,
    area: v.zones[0]?.zone.name ?? null,
    cuisines: cuisines.map((c) => c.name),
    icon: cuisines[0]?.icon ?? "utensils",
    ratingAvg: Math.round(v.ratingAvg * 10) / 10,
    ratingCount: v.ratingCount,
    priceFrom: v.items[0]?.price ?? null,
    minNoticeMins: v.minNoticeMins,
    isOpen: v.isOpen,
    coverImage: publicUrl(cover, 800),
    /** Up to three dish photos shown as small round thumbnails (not repeating the big picture). */
    dishPhotos: dishesWithPhotos
      .filter((i) => i.image !== cover)
      .slice(0, 3)
      .map((i) => ({ name: i.name, url: publicUrl(i.image, 160)! })),
  };
}

const visible = { status: "APPROVED" } satisfies Prisma.VendorWhereInput;

/** Vendors with a paid homepage slot running today, in slot order. */
export async function getFeaturedVendors(limit = 6) {
  const today = localDay(new Date());
  const bookings = await db.promotionBooking.findMany({
    where: {
      status: "ACTIVE",
      startDate: { lte: today },
      endDate: { gte: today },
      slot: { active: true, placement: "HOME_FEATURED" },
      vendor: visible,
    },
    orderBy: { slot: { sortOrder: "asc" } },
    include: { vendor: { include: cardInclude } },
    take: limit,
  });
  const seen = new Set<string>();
  return bookings
    .filter((b) => !seen.has(b.vendorId) && seen.add(b.vendorId))
    .map((b) => toCard(b.vendor));
}

export type VendorSearch = {
  city?: string; // slug or name
  cuisine?: string; // slug or name
  q?: string;
  open?: boolean; // only kitchens taking orders now
  sort?: "rating" | "new";
  take?: number;
};

export async function searchVendors(s: VendorSearch = {}) {
  const where: Prisma.VendorWhereInput = { ...visible };
  if (s.city) where.city = { OR: [{ slug: s.city }, { name: { equals: s.city, mode: "insensitive" } }] };
  if (s.cuisine) {
    where.cuisines = {
      some: { cuisine: { OR: [{ slug: s.cuisine }, { name: { equals: s.cuisine, mode: "insensitive" } }] } },
    };
  }
  if (s.open) where.isOpen = true;
  const q = s.q?.trim();
  if (q) {
    where.OR = [
      { kitchenName: { contains: q, mode: "insensitive" } },
      { cookName: { contains: q, mode: "insensitive" } },
      { bio: { contains: q, mode: "insensitive" } },
      { cuisines: { some: { cuisine: { name: { contains: q, mode: "insensitive" } } } } },
      { items: { some: { archived: false, name: { contains: q, mode: "insensitive" } } } },
    ];
  }
  const vendors = await db.vendor.findMany({
    where,
    include: cardInclude,
    orderBy: s.sort === "new" ? { approvedAt: "desc" } : [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
    take: s.take ?? 60,
  });
  return vendors.map(toCard);
}

/** Portions already taken today (or on `day`) for each item, counting every live order. */
export async function portionsUsed(itemIds: string[], day: Date, tx: Prisma.TransactionClient = db) {
  if (itemIds.length === 0) return new Map<string, number>();
  const rows = await tx.orderItem.groupBy({
    by: ["menuItemId"],
    where: {
      menuItemId: { in: itemIds },
      portionDate: day,
      vendorOrder: { status: { notIn: ["REJECTED", "CANCELLED"] } },
    },
    _sum: { quantity: true },
  });
  return new Map(rows.map((r) => [r.menuItemId!, r._sum.quantity ?? 0]));
}

export async function getVendorPage(slug: string) {
  const vendor = await db.vendor.findFirst({
    where: { slug, ...visible },
    include: {
      city: true,
      cuisines: { include: { cuisine: true } },
      zones: { include: { zone: true } },
      categories: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }] },
      items: { where: { archived: false }, orderBy: [{ name: "asc" }] },
    },
  });
  if (!vendor) return null;

  const used = await portionsUsed(
    vendor.items.filter((i) => i.dailyLimit != null).map((i) => i.id),
    localDay(new Date()),
  );

  const items = vendor.items.map((i) => {
    const left = i.dailyLimit == null ? null : Math.max(i.dailyLimit - (used.get(i.id) ?? 0), 0);
    return {
      id: i.id,
      name: i.name,
      description: i.description,
      price: i.price,
      image: publicUrl(i.image),
      categoryId: i.categoryId,
      isAvailable: i.isAvailable && left !== 0,
      portionsLeft: left,
    };
  });

  const groups = [
    ...vendor.categories.map((c) => ({ id: c.id, name: c.name, items: items.filter((i) => i.categoryId === c.id) })),
    { id: "other", name: vendor.categories.length ? "More dishes" : "Menu", items: items.filter((i) => !i.categoryId) },
  ].filter((g) => g.items.length > 0);

  return {
    id: vendor.id,
    slug: vendor.slug,
    kitchenName: vendor.kitchenName,
    cookName: vendor.cookName,
    bio: vendor.bio,
    story: vendor.story,
    cityName: vendor.city.name,
    cityId: vendor.cityId,
    isOpen: vendor.isOpen,
    minNoticeMins: vendor.minNoticeMins,
    ratingAvg: Math.round(vendor.ratingAvg * 10) / 10,
    ratingCount: vendor.ratingCount,
    coverImage: publicUrl(vendor.coverImage),
    photos: vendor.photos.map((p) => publicUrl(p)!).filter(Boolean),
    cuisines: vendor.cuisines.map((c) => c.cuisine),
    zones: vendor.zones.map((z) => ({ id: z.zone.id, name: z.zone.name })),
    menu: groups,
  };
}

export type VendorPage = NonNullable<Awaited<ReturnType<typeof getVendorPage>>>;

/** "Shirin Akter" → "Shirin A." */
export function shortName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}
