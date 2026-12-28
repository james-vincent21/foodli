import type { Metadata } from "next";
import { Container } from "@/components/ui/container";

export const metadata: Metadata = { title: "Terms & privacy" };

/** Starting text only: have it reviewed by a lawyer before launch. */
export default function LegalPage() {
  return (
    <Container className="max-w-3xl py-16 text-sm leading-relaxed">
      <h1 className="font-display text-4xl font-bold tracking-tight">Terms &amp; privacy</h1>
      <h2 className="mt-10 font-display text-xl font-semibold">Ordering</h2>
      <p className="mt-2 text-muted">foodli connects you with independent home cooks. Each cook prepares their part of your order and may accept or reject it. If a part is rejected or cancelled, the rest of your order continues and any card payment for that part is refunded.</p>
      <h2 className="mt-8 font-display text-xl font-semibold">Payment and delivery</h2>
      <p className="mt-2 text-muted">You pay foodli once per order, by cash on delivery or card. Delivery is carried out by the foodli team. The delivery fee depends on your zone and is shown before you order.</p>
      <h2 className="mt-8 font-display text-xl font-semibold">Home cooks</h2>
      <p className="mt-2 text-muted">Cooks are verified by the foodli team before they can sell. foodli deducts its commission and platform charges from each delivered order and pays cooks the rest.</p>
      <h2 className="mt-8 font-display text-xl font-semibold">Your data</h2>
      <p className="mt-2 text-muted">We store your name, phone number, email and addresses to deliver your orders and send you order updates by SMS and email. While one of our riders carries an order, the app sends their location, also in the background, so that customer and the foodli team can see it. It is deleted when the delivery is done. Card details are handled by Stripe and never stored by foodli. Identity documents uploaded by cooks are stored privately and only seen by the foodli team. Contact us to see or delete your data.</p>
    </Container>
  );
}
