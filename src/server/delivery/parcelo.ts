import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Client for the Parcelo Partner API (https://www.parcelo.uk/developers).
 * Server to server only: the Client Secret never reaches a browser or the mobile app.
 */

export type ParceloStatus = "PENDING" | "ASSIGNED" | "PICKED_UP" | "IN_TRANSIT" | "DELIVERED" | "CANCELLED";
export type ParcelType = "DOCUMENT" | "SMALL" | "MEDIUM" | "FRAGILE";
export const PARCEL_TYPES: ParcelType[] = ["DOCUMENT", "SMALL", "MEDIUM", "FRAGILE"];

type Stop = { name: string; phone: string; address: string; postcode: string };

export type ParceloParcel = {
  id: string;
  trackingCode: string;
  externalRef: string | null;
  test: boolean;
  status: ParceloStatus;
  parcelType: ParcelType;
  weightGrams: number;
  note: string | null;
  pickup: Stop & { lat?: number; lng?: number };
  drop: Stop & { lat?: number; lng?: number };
  distanceKm: number | null;
  deliveryChargePence: number | null;
  codPence: number;
  deliveryOtp: string | null;
  rider: { name: string; phone: string | null; image: string | null } | null;
  trackingUrl: string;
  createdAt: string;
  assignedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
};

export type ParceloEvent = {
  id: string;
  type: "parcel.status_changed";
  createdAt: string;
  data: { previousStatus: ParceloStatus | null; parcel: ParceloParcel };
};

export type ParceloMessage = {
  id: string;
  trackingCode: string;
  externalRef: string | null;
  from: "customer" | "sender" | "rider" | "staff";
  name: string;
  body: string;
  at: string;
};

export type NewParcel = {
  externalRef: string;
  pickup: Stop;
  drop: Stop;
  parcelType: ParcelType;
  weightGrams: number;
  note?: string;
  codPence?: number;
};

/** An error answer from Parcelo, or no answer. `retryable` follows Parcelo's guidance (429, 5xx, network). */
export class ParceloError extends Error {
  constructor(
    message: string,
    public status: number,
    public code: string,
  ) {
    super(message);
  }
  get retryable() {
    return this.status === 0 || this.status === 429 || this.status >= 500;
  }
}

const config = () => ({
  url: (process.env.PARCELO_API_URL || "https://www.parcelo.uk/api/partner/v1").replace(/\/$/, ""),
  clientId: process.env.PARCELO_CLIENT_ID ?? "",
  clientSecret: process.env.PARCELO_CLIENT_SECRET ?? "",
  webhookSecret: process.env.PARCELO_WEBHOOK_SECRET ?? "",
});

export const parceloConfigured = () => Boolean(config().clientId && config().clientSecret);
export const parceloApiUrl = () => config().url;
/** Sandbox credentials (pc_test_…): parcels never reach a real rider. */
export const parceloTestMode = () => config().clientId.startsWith("pc_test_");

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  const c = config();
  if (!c.clientId || !c.clientSecret) throw new ParceloError("Parcelo isn't connected: set PARCELO_CLIENT_ID and PARCELO_CLIENT_SECRET.", 0, "NOT_CONFIGURED");
  let res: Response;
  try {
    res = await fetch(`${c.url}${path}`, {
      method,
      headers: {
        "x-client-id": c.clientId,
        "x-client-secret": c.clientSecret,
        accept: "application/json",
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (err) {
    throw new ParceloError(`Couldn't reach Parcelo: ${(err as Error).message}`, 0, "NETWORK");
  }
  const json = (await res.json().catch(() => null)) as { data?: T; error?: { code?: string; message?: string } } | null;
  if (!res.ok || !json || json.data === undefined) {
    throw new ParceloError(json?.error?.message ?? `Parcelo answered ${res.status}.`, res.status, json?.error?.code ?? "UNKNOWN");
  }
  return json.data;
}

const ref = (r: string) => encodeURIComponent(r);

export const parcelo = {
  me: () => call<{ name: string; accountId: string; mode: "test" | "live" }>("GET", "/me"),
  quote: (pickupPostcode: string, dropPostcode: string, parcelType: ParcelType = "SMALL") =>
    call<{ distanceKm: number; deliveryChargePence: number; free: boolean }>("POST", "/quote", { pickupPostcode, dropPostcode, parcelType }),
  /** Safe to repeat with the same externalRef: Parcelo books it once. */
  book: (input: NewParcel) => call<ParceloParcel>("POST", "/parcels", input),
  get: (r: string) => call<ParceloParcel>("GET", `/parcels/${ref(r)}`),
  list: (status?: ParceloStatus, limit = 50) => call<ParceloParcel[]>("GET", `/parcels?limit=${limit}${status ? `&status=${status}` : ""}`),
  cancel: (r: string, reason?: string) => call<ParceloParcel>("POST", `/parcels/${ref(r)}/cancel`, { reason }),
  messages: async (r: string, after?: string) => {
    const query = after ? `?after=${encodeURIComponent(after)}` : "";
    return call<ParceloMessage[]>("GET", `/parcels/${ref(r)}/messages${query}`);
  },
  sendMessage: (r: string, body: string, from: "customer" | "sender", name: string) =>
    call<ParceloMessage>("POST", `/parcels/${ref(r)}/messages`, { body, from, name }),
  /** Sandbox only: moves a test parcel on, as a rider would. */
  simulate: (r: string, status?: ParceloStatus) => call<ParceloParcel>("POST", `/parcels/${ref(r)}/simulate`, status ? { status } : {}),
};

/**
 * Checks a webhook's `Parcelo-Signature: t=<unix>,v1=<hex>` header: HMAC-SHA256(secret, `${t}.${rawBody}`),
 * compared in constant time, and t no more than 5 minutes away.
 */
export function verifyParceloSignature(rawBody: string, header: string | null | undefined, now = Date.now()) {
  const secret = config().webhookSecret;
  if (!secret || !header) return false;
  const t = header.match(/t=(\d+)/)?.[1];
  const v1 = header.match(/v1=([a-f0-9]+)/)?.[1];
  if (!t || !v1) return false;
  if (Math.abs(now / 1000 - Number(t)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return expected.length === v1.length && timingSafeEqual(Buffer.from(expected), Buffer.from(v1));
}
