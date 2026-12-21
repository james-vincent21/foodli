import "server-only";

/**
 * Whether a UK postcode really exists, from postcodes.io (the open data Parcelo also uses to place
 * pickups on the map). Answers null when it can't tell (no network): the caller then trusts the shape.
 */
export async function ukPostcodeExists(postcode: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}/validate`, {
      signal: AbortSignal.timeout(4000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: boolean };
    return typeof json.result === "boolean" ? json.result : null;
  } catch {
    return null;
  }
}
