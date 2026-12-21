/** Social login providers the UI knows about. Each one is switched on by its env vars. */
export const SOCIAL_PROVIDERS = ["google", "apple"] as const;
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number];

export function isGoogleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function isAppleConfigured() {
  return Boolean(
    process.env.APPLE_CLIENT_ID &&
      process.env.APPLE_TEAM_ID &&
      process.env.APPLE_KEY_ID &&
      process.env.APPLE_PRIVATE_KEY,
  );
}

export function getEnabledProviders(): SocialProvider[] {
  return SOCIAL_PROVIDERS.filter((p) => (p === "google" ? isGoogleConfigured() : isAppleConfigured()));
}

/** Buttons on the sign-in form: Google always (it says so if not set up yet), Apple once configured. */
export function getShownProviders(): SocialProvider[] {
  return SOCIAL_PROVIDERS.filter((p) => p === "google" || isAppleConfigured());
}
