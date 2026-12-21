import "server-only";

/** Server configuration, read once. Optional services fall back to dev-friendly behaviour when unset. */
export const env = {
  appUrl: (process.env.APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  databaseUrl: process.env.DATABASE_URL ?? "",
  redisUrl: process.env.REDIS_URL ?? "",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  isProduction: process.env.NODE_ENV === "production",
};

export const stripeEnabled = () => Boolean(env.stripeSecretKey);
