import "server-only";
import Stripe from "stripe";
import { env } from "./env";

let client: Stripe | null = null;

export function getStripe() {
  if (!env.stripeSecretKey) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY).");
  client ??= new Stripe(env.stripeSecretKey);
  return client;
}
