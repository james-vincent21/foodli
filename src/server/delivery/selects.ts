import type { Prisma } from "@/generated/prisma/client";

/** What the customer (and the mobile app) sees about a delivery. */
export const customerDeliverySelect = {
  id: true,
  status: true,
  attempt: true,
  trackingCode: true,
  trackingUrl: true,
  deliveryOtp: true,
  riderName: true,
  riderPhone: true,
  assignedAt: true,
  pickedUpAt: true,
  deliveredAt: true,
} satisfies Prisma.DeliverySelect;

/** What the cook sees: who collects the food, never the customer's delivery code. */
export const vendorDeliverySelect = {
  id: true,
  status: true,
  attempt: true,
  trackingCode: true,
  riderName: true,
  riderPhone: true,
  assignedAt: true,
  pickedUpAt: true,
} satisfies Prisma.DeliverySelect;
