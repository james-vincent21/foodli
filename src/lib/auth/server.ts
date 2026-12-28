import { betterAuth, type BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { bearer } from "better-auth/plugins/bearer";
import { emailOTP } from "better-auth/plugins/email-otp";
import { phoneNumber } from "better-auth/plugins/phone-number";
import { headers } from "next/headers";
import { cache } from "react";
import { siteConfig } from "@/config/site";
import { db } from "@/server/db";
import { notify } from "@/server/notifications";
import { consume } from "@/server/rate-limit";
import { isSuperAdminEmail } from "@/server/super-admin";
import { createAppleClientSecret } from "./apple-client-secret";
import { phoneToPlaceholderEmail } from "./phone";
import { isAppleConfigured, isGoogleConfigured } from "./providers";

const socialProviders: NonNullable<BetterAuthOptions["socialProviders"]> = {};

if (isGoogleConfigured()) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID!,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    prompt: "select_account",
  };
}

if (isAppleConfigured()) {
  socialProviders.apple = {
    clientId: process.env.APPLE_CLIENT_ID!,
    clientSecret: createAppleClientSecret({
      teamId: process.env.APPLE_TEAM_ID!,
      keyId: process.env.APPLE_KEY_ID!,
      clientId: process.env.APPLE_CLIENT_ID!,
      privateKey: process.env.APPLE_PRIVATE_KEY!,
    }),
    // Lets the iOS app sign in with a native Apple ID token against the same API.
    appBundleIdentifier: process.env.APPLE_APP_BUNDLE_ID || undefined,
  };
}

export const auth = betterAuth({
  appName: siteConfig.name,
  baseURL: process.env.BETTER_AUTH_URL,
  secret: process.env.BETTER_AUTH_SECRET,
  database: prismaAdapter(db, { provider: "postgresql" }),
  socialProviders,
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await notify("password_reset", { email: user.email }, { name: user.name, url });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await notify("verify_email", { email: user.email }, { name: user.name, url });
    },
  },
  databaseHooks: {
    user: {
      // A super admin's address becomes ADMIN once it is verified: at sign-up (Google) or on confirming it.
      create: {
        before: async (user) => {
          if (!isSuperAdminEmail(user.email)) return;
          // Nobody may pre-register a super admin's address with a password: it must arrive verified.
          if (!user.emailVerified) {
            throw new APIError("FORBIDDEN", { message: "This email is reserved. Continue with Google instead." });
          }
          return { data: { ...user, role: "ADMIN" } };
        },
      },
      update: {
        after: async (user) => {
          if (user.emailVerified && isSuperAdminEmail(user.email)) {
            await db.user.updateMany({ where: { id: user.id, role: { not: "ADMIN" } }, data: { role: "ADMIN", banned: false } });
          }
        },
      },
    },
  },
  user: {
    changeEmail: { enabled: false },
    additionalFields: {
      // Set by the platform (vendor approval, admin), never by the client.
      role: { type: "string", input: false, defaultValue: "CUSTOMER" },
    },
  },
  // Apple posts the OAuth callback from its own origin; the mobile app uses its own scheme.
  trustedOrigins: ["https://appleid.apple.com", "foodli://"],
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/phone-number/send-otp": { window: 60 * 10, max: 3 },
      "/phone-number/verify": { window: 60 * 10, max: 10 },
      "/sign-in/email": { window: 60, max: 5 },
      "/email-otp/send-verification-otp": { window: 60 * 10, max: 5 },
      "/email-otp/request-password-reset": { window: 60 * 10, max: 5 },
      "/sign-in/email-otp": { window: 60 * 10, max: 10 },
      "/email-otp/reset-password": { window: 60 * 10, max: 10 },
      "/sign-up/email": { window: 60 * 10, max: 5 },
      "/request-password-reset": { window: 60 * 10, max: 3 },
    },
    customStorage: { consume },
  },
  advanced: {
    // Behind Caddy and Cloudflare: Cloudflare's header first, then the proxy's.
    ipAddress: { ipAddressHeaders: ["cf-connecting-ip", "x-forwarded-for"] },
  },
  plugins: [
    phoneNumber({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 5,
      phoneNumberValidator: (n) => /^\+\d{10,15}$/.test(n),
      sendOTP: async ({ phoneNumber, code }) => {
        if (process.env.NODE_ENV !== "production") console.info(`[otp:dev] ${phoneNumber} → ${code}`);
        await notify("otp", { phone: phoneNumber }, { code });
      },
      signUpOnVerification: {
        getTempEmail: phoneToPlaceholderEmail,
        getTempName: (n) => `Guest ${n.slice(-4)}`,
      },
    }),
    // The mobile app signs in, signs up and resets passwords with a 6-digit code by email.
    emailOTP({
      otpLength: 6,
      expiresIn: 600,
      allowedAttempts: 5,
      storeOTP: "hashed",
      sendVerificationOTP: async ({ email, otp }) => {
        if (process.env.NODE_ENV !== "production") console.info(`[otp:dev] ${email} → ${otp}`);
        await notify("email_code", { email }, { code: otp });
      },
    }),
    // Lets the mobile app send "Authorization: Bearer <token>" instead of cookies.
    bearer(),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;

/** Current session for server components and route handlers, deduplicated per request. */
export const getSession = cache(async () => auth.api.getSession({ headers: await headers() }));
