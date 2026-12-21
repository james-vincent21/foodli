import "server-only";
import type Stripe from "stripe";
import { env } from "@/server/env";
import { getStripe } from "@/server/stripe";
import { cancelUnpaidOrder, markOrderPaid } from "./checkout";
import { activateBooking, cancelPendingBooking } from "./promotions";

/** Verifies the Stripe signature, then applies the event. Safe to receive the same event twice. */
export async function handleStripeWebhook(rawBody: string, signature: string | null) {
  if (!signature || !env.stripeWebhookSecret) throw new Error("Missing signature or webhook secret");
  const event = getStripe().webhooks.constructEvent(rawBody, signature, env.stripeWebhookSecret);

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.payment_status !== "paid") break; // async methods confirm later
      const pi = typeof s.payment_intent === "string" ? s.payment_intent : (s.payment_intent?.id ?? null);
      if (s.metadata?.kind === "order" && s.metadata.orderId) await markOrderPaid(s.metadata.orderId, pi);
      if (s.metadata?.kind === "promotion" && s.metadata.bookingId) await activateBooking(s.metadata.bookingId);
      break;
    }
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed": {
      const s = event.data.object as Stripe.Checkout.Session;
      if (s.metadata?.kind === "order" && s.metadata.orderId) await cancelUnpaidOrder(s.metadata.orderId);
      if (s.metadata?.kind === "promotion" && s.metadata.bookingId) await cancelPendingBooking(s.metadata.bookingId);
      break;
    }
  }
  return event.type;
}
