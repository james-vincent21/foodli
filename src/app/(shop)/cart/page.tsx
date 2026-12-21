import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return (
    <Container className="py-10">
      <h1 className="mb-6 font-display text-3xl font-semibold tracking-tight">Your cart</h1>
      <CartView />
    </Container>
  );
}
