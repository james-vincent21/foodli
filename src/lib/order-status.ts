/** Labels and colours for a vendor part's status. Shared by every dashboard. */
export const STATUS_LABEL: Record<string, string> = {
  AWAITING_PAYMENT: "Awaiting payment",
  PENDING: "Waiting for cook",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  READY: "Ready for pickup",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  REJECTED: "Rejected by cook",
  CANCELLED: "Cancelled",
};

export const STATUS_TONE: Record<string, string> = {
  AWAITING_PAYMENT: "bg-zinc-100 text-zinc-700",
  PENDING: "bg-amber-100 text-amber-800",
  ACCEPTED: "bg-sky-100 text-sky-800",
  PREPARING: "bg-indigo-100 text-indigo-800",
  READY: "bg-violet-100 text-violet-800",
  OUT_FOR_DELIVERY: "bg-orange-100 text-orange-800",
  DELIVERED: "bg-lime text-lime-deep",
  REJECTED: "bg-danger-soft text-danger",
  CANCELLED: "bg-zinc-200 text-zinc-700",
};

/** The customer-facing progress steps, in order. */
export const PROGRESS = ["PENDING", "ACCEPTED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"] as const;

export const VENDOR_TONE = { PENDING: "amber", APPROVED: "green", SUSPENDED: "zinc", REJECTED: "zinc" } as const;
