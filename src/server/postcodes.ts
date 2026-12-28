import "server-only";

const points = new Map<string, { lat: number; lng: number } | null>();

/** The middle of a UK postcode, for the map. Null when unknown. */
export async function postcodePoint(postcode: string | null | undefined) {
  if (!postcode) return null;
  const key = postcode.replace(/\s+/g, "").toUpperCase();
  const known = points.get(key);
  if (known !== undefined) return known;
  try {
    const res = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(key)}`, { signal: AbortSignal.timeout(3000), cache: "no-store" });
    if (!res.ok && res.status !== 404) return null; // their problem, ask again next time
    const r = res.ok ? ((await res.json()) as { result?: { latitude: number | null; longitude: number | null } }).result : null;
    const point = r?.latitude != null && r.longitude != null ? { lat: r.latitude, lng: r.longitude } : null;
    if (points.size > 2000) points.clear();
    points.set(key, point);
    return point;
  } catch {
    return null;
  }
}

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
