import { Bike, ExternalLink, KeyRound, Phone } from "lucide-react";
import type { DeliveryStatus } from "@/generated/prisma/enums";
import { Pill } from "@/components/ui/bits";

export const DELIVERY_LABEL: Record<DeliveryStatus, string> = {
  BOOKING: "Booking a rider",
  PENDING: "Finding a rider",
  ASSIGNED: "Rider assigned",
  PICKED_UP: "Collected",
  IN_TRANSIT: "On the way",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  FAILED: "Booking failed",
};

const TONE: Record<DeliveryStatus, "neutral" | "brand" | "green" | "amber" | "zinc" | "danger" | "peach"> = {
  BOOKING: "amber",
  PENDING: "amber",
  ASSIGNED: "peach",
  PICKED_UP: "brand",
  IN_TRANSIT: "brand",
  DELIVERED: "green",
  CANCELLED: "zinc",
  FAILED: "danger",
};

export function DeliveryPill({ status, test }: { status: DeliveryStatus; test?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1">
      <Pill tone={TONE[status]}>{DELIVERY_LABEL[status]}</Pill>
      {test && <Pill tone="zinc">Test</Pill>}
    </span>
  );
}

type RiderInfo = {
  status: DeliveryStatus;
  riderName: string | null;
  riderPhone: string | null;
  trackingCode: string | null;
  trackingUrl?: string | null;
  deliveryOtp?: string | null;
};

/** Rider, tracking link and (for the customer and staff) the delivery code. */
export function RiderLine({ d, showOtp = false }: { d: RiderInfo; showOtp?: boolean }) {
  const live = d.status !== "CANCELLED" && d.status !== "FAILED" && d.status !== "DELIVERED";
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
      {d.riderName ? (
        <span className="inline-flex items-center gap-1.5"><Bike className="size-4 text-brand" aria-hidden /> {d.riderName}</span>
      ) : (
        live && <span className="inline-flex items-center gap-1.5 text-muted"><Bike className="size-4" aria-hidden /> Rider not assigned yet</span>
      )}
      {d.riderPhone && live && (
        <a href={`tel:${d.riderPhone}`} className="inline-flex items-center gap-1.5 text-brand"><Phone className="size-4" aria-hidden /> {d.riderPhone}</a>
      )}
      {showOtp && d.deliveryOtp && live && (
        <span className="inline-flex items-center gap-1.5"><KeyRound className="size-4 text-brand" aria-hidden /> Delivery code <strong className="font-mono tracking-widest">{d.deliveryOtp}</strong></span>
      )}
      {d.trackingUrl && d.trackingCode && (
        <a href={d.trackingUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-brand">
          Track {d.trackingCode} <ExternalLink className="size-3.5" aria-hidden />
        </a>
      )}
    </div>
  );
}

/** The customer's view of their courier: status, rider, delivery code and tracking. */
export function CustomerDelivery({ d }: { d: RiderInfo & { status: DeliveryStatus } }) {
  if (d.status === "CANCELLED" || d.status === "FAILED") return null;
  const live = d.status !== "DELIVERED";
  return (
    <div className="mt-3 rounded-xl bg-cream-soft p-3">
      <p className="flex items-center gap-2 text-sm font-semibold"><Bike className="size-4 text-brand" aria-hidden /> {CUSTOMER_LABEL[d.status]}</p>
      <div className="mt-1.5"><RiderLine d={d} showOtp /></div>
      {live && d.deliveryOtp && <p className="mt-1.5 text-xs text-muted">Give the delivery code to the rider when your food arrives, not before.</p>}
    </div>
  );
}

const CUSTOMER_LABEL: Record<DeliveryStatus, string> = {
  BOOKING: "Booking a rider",
  PENDING: "Finding a rider for you",
  ASSIGNED: "Your rider is heading to the kitchen",
  PICKED_UP: "Your rider has your food",
  IN_TRANSIT: "Your food is on the way",
  DELIVERED: "Delivered",
  CANCELLED: "Delivery cancelled",
  FAILED: "Delivery being arranged",
};
