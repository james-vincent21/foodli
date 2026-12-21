import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { CheckoutForm } from "@/components/cart/checkout-form";
import { Skeleton } from "@/components/ui/bits";
import { Container } from "@/components/ui/container";
import { requireUser } from "@/server/auth";
import { stripeEnabled } from "@/server/env";
import { listAddresses } from "@/server/services/addresses";
import { listCities } from "@/server/services/catalog";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  return (
    <Container className="py-10">
      <h1 className="mb-6 font-display text-3xl font-semibold tracking-tight">Checkout</h1>
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Checkout searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function Checkout({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  await connection();
  const user = await requireUser("/checkout");
  const [addresses, cities] = await Promise.all([listAddresses(user.id), listCities()]);
  return (
    <CheckoutForm
      addresses={addresses}
      cities={cities.map((c) => ({ id: c.id, name: c.name, zones: c.zones.map((z) => ({ id: z.id, name: z.name, deliveryFee: z.deliveryFee })) }))}
      stripe={stripeEnabled()}
      user={{ name: user.name, phone: user.phoneNumber }}
      cancelledCode={typeof sp.cancelled === "string" ? sp.cancelled : undefined}
    />
  );
}
