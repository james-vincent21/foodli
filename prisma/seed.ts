/**
 * Seeds reference data (cities, zones, cuisines, settings, promotion slots) and, unless
 * SEED_DEMO=0, demo kitchens with menus, a demo customer and sample orders.
 *
 *   npm run db:seed
 *
 * Accounts (change the passwords after first login, or set the SEED_* env vars):
 *   admin     SEED_ADMIN_EMAIL    / SEED_ADMIN_PASSWORD     (default admin@foodli.local / ChangeMe123!)
 *   delivery  rider@foodli.local / ChangeMe123!   (demo only)
 *   customer  customer@foodli.local / ChangeMe123! (demo only)
 *   cooks     <slug>@foodli.local / ChangeMe123!   (demo only)
 */
import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });

import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "../src/generated/prisma/client";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
const pounds = (n: number) => Math.round(n * 100); // stored in pence
const DEMO = process.env.SEED_DEMO !== "0";
const DEMO_PASSWORD = "ChangeMe123!";

/** Every neighbourhood of Tower Hamlets (east London), with its delivery fee in pounds. */
const CITIES: Record<string, [string, number][]> = {
  "Tower Hamlets": [
    // Around Whitechapel and Brick Lane
    ["Aldgate", 2.49], ["Spitalfields & Banglatown", 2.49], ["Weavers", 2.49], ["Whitechapel", 2.49], ["Shadwell", 2.49],
    ["St George in the East", 2.49], ["Stepney", 2.49], ["Stepney Green", 2.49], ["Wapping", 2.49], ["St Katharine Docks", 2.49],
    ["Bethnal Green", 2.49], ["Globe Town", 2.49], ["Mile End", 2.49], ["Limehouse", 2.49],
    // Bow and Poplar
    ["Bow", 2.99], ["Bow Common", 2.99], ["Old Ford", 2.99], ["Fish Island", 2.99], ["Bromley-by-Bow", 2.99], ["Poplar", 2.99], ["Lansbury", 2.99],
    // Docklands and the Isle of Dogs
    ["Canary Wharf", 3.49], ["Isle of Dogs", 3.49], ["Millwall", 3.49], ["Cubitt Town", 3.49], ["Island Gardens", 3.49], ["Blackwall", 3.49], ["Leamouth", 3.49],
  ],
};

const CUISINES: [string, string][] = [
  ["Bengali", "cooking-pot"],
  ["Biryani", "wheat"],
  ["Snacks & Pitha", "cookie"],
  ["Healthy", "salad"],
  ["Chinese", "soup"],
  ["Desserts", "cake"],
  ["Kebab & Grill", "flame"],
  ["Breakfast", "egg"],
];

const slugify = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function upsertUser(email: string, name: string, role: "ADMIN" | "VENDOR" | "DELIVERY" | "CUSTOMER", password: string, phone?: string) {
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) return existing;
  const id = randomUUID();
  const user = await db.user.create({
    data: { id, email, name, role, emailVerified: true, phoneNumber: phone, phoneNumberVerified: phone ? true : null },
  });
  await db.account.create({
    data: { id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: await hashPassword(password) },
  });
  return user;
}

type Dish = [name: string, price: number, description: string, category: string, dailyLimit?: number];

const KITCHENS: {
  name: string;
  cook: string;
  city: string;
  zones: string[];
  address: [line: string, postcode: string];
  cuisines: string[];
  bio: string;
  story: string;
  notice: number;
  dishes: Dish[];
}[] = [
  {
    name: "Nani's Kitchen",
    cook: "Shirin Akter",
    city: "Tower Hamlets",
    zones: ["Whitechapel", "Spitalfields & Banglatown", "Shadwell", "Stepney", "Aldgate"],
    address: ["40 Fieldgate Street, London", "E1 1BB"],
    cuisines: ["Bengali"],
    bio: "Everyday Bengali home meals, the way Nani made them.",
    story:
      "I learned to cook in my grandmother's kitchen in Kushtia. Every dish here is cooked in small batches with mustard oil, fresh spices I grind myself, and fish from Billingsgate each morning.",
    notice: 45,
    dishes: [
      ["Shorshe Ilish", 12.5, "Hilsa in a sharp mustard gravy, with steamed rice.", "Mains", 12],
      ["Chicken Jhol", 8.5, "Light home-style chicken curry with potatoes.", "Mains"],
      ["Bhuna Khichuri", 7, "Rice and moong dal with ghee, egg and begun bhaja.", "Mains", 30],
      ["Aloo Bhorta & Dal", 5, "Mashed potato with mustard oil and onion, with masoor dal.", "Sides"],
      ["Begun Bhaja", 3, "Crisp fried aubergine slices.", "Sides"],
    ],
  },
  {
    name: "Biryani Ghor",
    cook: "Rafiq Hasan",
    city: "Tower Hamlets",
    zones: ["Bethnal Green", "Globe Town", "Weavers", "Mile End", "Whitechapel"],
    address: ["120 Roman Road, London", "E2 0QN"],
    cuisines: ["Biryani", "Kebab & Grill"],
    bio: "Wedding-style kacchi and tehari, slow-cooked in a dum pot.",
    story: "My family has cooked kacchi for weddings for three generations, and now we cook it in east London. Order two hours ahead: real kacchi can't be rushed.",
    notice: 120,
    dishes: [
      ["Mutton Kacchi (half)", 11.5, "Basmati, tender mutton, potato and borhani.", "Biryani", 40],
      ["Beef Tehari", 9, "Mustard-oil tehari with small beef pieces.", "Biryani", 50],
      ["Chicken Roast", 7, "Wedding-style sweet and rich chicken roast.", "Sides"],
      ["Jali Kebab", 3.5, "Spiced beef patty in an egg lace.", "Sides"],
      ["Borhani (500 ml)", 3, "Spiced yoghurt drink.", "Drinks"],
    ],
  },
  {
    name: "Pitha Bari",
    cook: "Nasrin Kabir",
    city: "Tower Hamlets",
    zones: ["Poplar", "Lansbury", "Limehouse", "Bromley-by-Bow", "Canary Wharf"],
    address: ["25 Chrisp Street, London", "E14 6BT"],
    cuisines: ["Snacks & Pitha", "Desserts"],
    bio: "Winter pitha all year round.",
    story: "Bhapa, chitoi, patishapta: I make the pitha my mother made every winter in Sandwip, with date-palm jaggery when it's in season.",
    notice: 30,
    dishes: [
      ["Bhapa Pitha (4 pcs)", 4.5, "Steamed rice cake with coconut and jaggery.", "Pitha", 60],
      ["Patishapta (4 pcs)", 5, "Crepes rolled with kheer and coconut.", "Pitha", 40],
      ["Chitoi Pitha with Shutki Bhorta", 6, "Rice cakes with dried-fish bhorta.", "Pitha"],
      ["Payesh", 4, "Rice pudding with nolen gur.", "Desserts"],
    ],
  },
  {
    name: "Green Bowl",
    cook: "Tahmina Rahman",
    city: "Tower Hamlets",
    zones: ["Canary Wharf", "Isle of Dogs", "Millwall", "Cubitt Town", "Limehouse"],
    address: ["18 Westferry Road, London", "E14 8LW"],
    cuisines: ["Healthy", "Breakfast"],
    bio: "Light, fresh bowls and salads.",
    story: "A nutritionist cooking at home: balanced bowls with seasonal vegetables and lean protein.",
    notice: 40,
    dishes: [
      ["Grilled Chicken Bowl", 9.5, "Brown rice, grilled chicken, sautéed greens.", "Bowls", 25],
      ["Chickpea Salad", 7.5, "Chickpeas, cucumber, tomato, lemon dressing.", "Salads"],
      ["Overnight Oats", 5.5, "Oats, yoghurt, banana and honey.", "Breakfast"],
    ],
  },
  {
    name: "Wok Bari",
    cook: "Imran Chowdhury",
    city: "Tower Hamlets",
    zones: ["Bow", "Old Ford", "Fish Island", "Bow Common", "Mile End"],
    address: ["90 Bow Road, London", "E3 2AN"],
    cuisines: ["Chinese"],
    bio: "Deshi-Chinese favourites from a home wok.",
    story: "Thai soup, chowmein and chilli chicken: the deshi-Chinese food we all grew up with.",
    notice: 35,
    dishes: [
      ["Chicken Chowmein", 8, "Stir-fried noodles with chicken and vegetables.", "Noodles"],
      ["Thai Soup (2 people)", 9, "Hot and sour clear soup.", "Soups"],
      ["Chilli Chicken", 9.5, "Crisp chicken with green chillies and onion.", "Mains"],
    ],
  },
];

async function main() {
  await db.settings.upsert({ where: { id: "global" }, create: { id: "global", commissionRate: 15, platformCharge: pounds(0.5) }, update: {} });

  const zoneIds = new Map<string, string>();
  let ci = 0;
  for (const [city, zones] of Object.entries(CITIES)) {
    const c = await db.city.upsert({
      where: { name: city },
      create: { name: city, slug: slugify(city), sortOrder: ci++ },
      update: {},
    });
    for (const [zone, fee] of zones) {
      const z = await db.zone.upsert({
        where: { cityId_name: { cityId: c.id, name: zone } },
        create: { cityId: c.id, name: zone, deliveryFee: pounds(fee) },
        update: {},
      });
      zoneIds.set(`${city}/${zone}`, z.id);
    }
  }

  const cuisineIds = new Map<string, string>();
  for (const [i, [name, icon]] of CUISINES.entries()) {
    const c = await db.cuisine.upsert({ where: { name }, create: { name, icon, slug: slugify(name), sortOrder: i }, update: {} });
    cuisineIds.set(name, c.id);
  }

  if ((await db.promotionSlot.count()) === 0) {
    await db.promotionSlot.createMany({
      data: [1, 2, 3].map((n) => ({
        name: `Homepage featured #${n}`,
        description: `Position ${n} in "Featured kitchens" on the homepage.`,
        durationDays: 7,
        price: pounds(n === 1 ? 25 : 20),
        sortOrder: n,
      })),
    });
  }

  // Production (SEED_DEMO=0) creates no password admin unless one is given: the super admin
  // (SUPER_ADMIN_EMAILS) becomes admin on first verified sign-in instead.
  if (DEMO || process.env.SEED_ADMIN_PASSWORD) {
    const adminEmail = process.env.SEED_ADMIN_EMAIL ?? "admin@foodli.local";
    await upsertUser(adminEmail, "Foodli Admin", "ADMIN", process.env.SEED_ADMIN_PASSWORD ?? DEMO_PASSWORD);
    console.log(`✓ admin ${adminEmail}`);
  }
  console.log("✓ reference data");

  if (!DEMO) return;

  await upsertUser("rider@foodli.local", "Karim (Delivery)", "DELIVERY", DEMO_PASSWORD, "+447700900001");
  const customer = await upsertUser("customer@foodli.local", "Ayesha Siddiqua", "CUSTOMER", DEMO_PASSWORD, "+447700900002");

  const slots = await db.promotionSlot.findMany({ orderBy: { sortOrder: "asc" } });
  const today = new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z");

  for (const [k, kitchen] of KITCHENS.entries()) {
    const slug = slugify(kitchen.name);
    if (await db.vendor.findUnique({ where: { slug } })) continue;
    const user = await upsertUser(`${slug}@foodli.local`, kitchen.cook, "VENDOR", DEMO_PASSWORD, `+4477009000${10 + k}`);
    const city = await db.city.findUniqueOrThrow({ where: { name: kitchen.city } });
    const vendor = await db.vendor.create({
      data: {
        userId: user.id,
        slug,
        kitchenName: kitchen.name,
        cookName: kitchen.cook,
        phone: `+4477009000${10 + k}`,
        email: user.email,
        bio: kitchen.bio,
        story: kitchen.story,
        address: kitchen.address[0],
        postcode: kitchen.address[1],
        cityId: city.id,
        status: "APPROVED",
        approvedAt: new Date(),
        minNoticeMins: kitchen.notice,
        cuisines: { create: kitchen.cuisines.map((c) => ({ cuisineId: cuisineIds.get(c)! })) },
        zones: { create: kitchen.zones.map((z) => ({ zoneId: zoneIds.get(`${kitchen.city}/${z}`)! })) },
      },
    });
    const categories = [...new Set(kitchen.dishes.map((d) => d[3]))];
    const catIds = new Map<string, string>();
    for (const [i, name] of categories.entries()) {
      const c = await db.menuCategory.create({ data: { vendorId: vendor.id, name, sortOrder: i } });
      catIds.set(name, c.id);
    }
    for (const [name, price, description, category, dailyLimit] of kitchen.dishes) {
      await db.menuItem.create({
        data: { vendorId: vendor.id, name, price: pounds(price), description, categoryId: catIds.get(category), dailyLimit: dailyLimit ?? null },
      });
    }
    // The first three kitchens hold the homepage slots for this week.
    if (k < 3 && slots[k]) {
      await db.promotionBooking.create({
        data: {
          slotId: slots[k].id,
          vendorId: vendor.id,
          startDate: today,
          endDate: new Date(today.getTime() + 6 * 86400_000),
          amount: slots[k].price,
          status: "ACTIVE",
          paidAt: new Date(),
        },
      });
    }
  }

  // A demo address and one delivered, reviewed order for the demo customer.
  if ((await db.address.count({ where: { userId: customer.id } })) === 0) {
    const zoneId = zoneIds.get("Tower Hamlets/Whitechapel")!;
    await db.address.create({
      data: { userId: customer.id, label: "Home", recipient: customer.name, phone: "+447700900002", line1: "Flat 7, 25 New Road, London", postcode: "E1 1LN", notes: "Blue door, ring twice", zoneId, isDefault: true },
    });
    const vendor = await db.vendor.findUniqueOrThrow({ where: { slug: "nanis-kitchen" }, include: { items: true } });
    const item = vendor.items.find((i) => i.name === "Chicken Jhol")!;
    const subtotal = item.price * 2;
    const commission = Math.round(subtotal * 0.15);
    const placed = new Date(Date.now() - 3 * 86400_000);
    await db.order.create({
      data: {
        code: "HP-DEMO01",
        customerId: customer.id,
        zoneId,
        recipient: customer.name,
        phone: "+447700900002",
        addressLine: "Flat 7, 25 New Road, London",
        addressPostcode: "E1 1LN",
        zoneName: "Whitechapel",
        cityName: "Tower Hamlets",
        itemsTotal: subtotal,
        deliveryFee: pounds(2.49),
        total: subtotal + pounds(2.49),
        currency: "GBP",
        paymentMethod: "COD",
        paymentStatus: "PAID",
        placedAt: placed,
        createdAt: placed,
        parts: {
          create: {
            vendorId: vendor.id,
            status: "DELIVERED",
            subtotal,
            commissionRate: 15,
            commissionAmount: commission,
            platformCharge: pounds(0.5),
            vendorEarning: subtotal - commission - pounds(0.5),
            readyBy: new Date(placed.getTime() + 45 * 60_000),
            cashCollected: true,
            deliveredAt: new Date(placed.getTime() + 90 * 60_000),
            settledAt: new Date(placed.getTime() + 90 * 60_000),
            items: { create: { menuItemId: item.id, name: item.name, unitPrice: item.price, quantity: 2, portionDate: new Date(placed.toISOString().slice(0, 10)) } },
            events: {
              create: (["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"] as const).map((status, i) => ({
                status,
                createdAt: new Date(placed.getTime() + i * 15 * 60_000),
              })),
            },
          },
        },
      },
    });
    const part = await db.vendorOrder.findFirstOrThrow({ where: { order: { code: "HP-DEMO01" } } });
    await db.review.create({
      data: { vendorOrderId: part.id, vendorId: vendor.id, customerId: customer.id, rating: 5, comment: "Tasted exactly like home. The jhol was perfect." },
    });
  }

  // Ratings always come from real, visible reviews.
  for (const v of await db.vendor.findMany({ select: { id: true } })) {
    const agg = await db.review.aggregate({ where: { vendorId: v.id, hidden: false }, _avg: { rating: true }, _count: true });
    await db.vendor.update({ where: { id: v.id }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
  }

  console.log(`✓ demo data. Demo password for every demo account: ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
