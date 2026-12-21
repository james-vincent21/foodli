import "server-only";
import { z } from "zod";
import { AppError } from "@/server/errors";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";
import { inbox, live } from "@/server/realtime";
import { publicUrl } from "@/server/storage";
import { shortName } from "./catalog";

export const reviewSchema = z.object({
  partId: z.string().min(1),
  rating: z.number().int().min(1, "Choose a rating.").max(5),
  comment: z.string().trim().max(1000).default(""),
});

/** Only the customer, only after delivery, one per vendor part. Posting again edits it. */
export async function createReview(customerId: string, raw: unknown) {
  const input = reviewSchema.parse(raw);
  const part = await db.vendorOrder.findUnique({ where: { id: input.partId }, include: { order: true, review: true, vendor: { select: { userId: true } } } });
  if (!part || part.order.customerId !== customerId) throw new AppError("Order not found.", 404);
  if (part.status !== "DELIVERED") throw new AppError("You can review once your food is delivered.");

  if (part.review) {
    await db.review.update({ where: { id: part.review.id }, data: { rating: input.rating, comment: input.comment, editedAt: new Date() } });
  } else {
    await db.review.create({
      data: { vendorOrderId: part.id, vendorId: part.vendorId, customerId, rating: input.rating, comment: input.comment },
    });
  }
  await refreshRating(part.vendorId);
  if (!part.review) {
    await inbox.push([part.vendor.userId], {
      kind: "review",
      title: `New ${input.rating}-star review`,
      body: input.comment ? input.comment.slice(0, 140) : `Order ${part.order.code}`,
      url: "/vendor/reviews",
    });
  }
  live.changed([part.vendor.userId], ["reviews"], { admins: true });
}

const publicInclude = {
  customer: { select: { name: true, image: true } },
  vendorOrder: { select: { items: { select: { name: true } } } },
} satisfies Prisma.ReviewInclude;

type PublicReviewRow = Prisma.ReviewGetPayload<{ include: typeof publicInclude }>;

/** What anyone may see of a review: first name and initial, never contact details. */
function toPublic(r: PublicReviewRow) {
  return {
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt,
    edited: Boolean(r.editedAt),
    author: shortName(r.customer.name),
    authorImage: publicUrl(r.customer.image, 80),
    dishes: [...new Set(r.vendorOrder.items.map((i) => i.name))],
  };
}

export type PublicReview = ReturnType<typeof toPublic>;

/** Count of visible reviews at each star level, 5 → 1. */
export async function ratingBreakdown(vendorId: string) {
  const rows = await db.review.groupBy({ by: ["rating"], where: { vendorId, hidden: false }, _count: true });
  const counts = new Map(rows.map((r) => [r.rating, r._count]));
  return [5, 4, 3, 2, 1].map((stars) => ({ stars, count: counts.get(stars) ?? 0 }));
}

export const REVIEWS_PER_PAGE = 10;

export async function listVendorReviews(vendorId: string, page = 1, take = REVIEWS_PER_PAGE) {
  const where = { vendorId, hidden: false };
  const [rows, total] = await Promise.all([
    db.review.findMany({ where, orderBy: { createdAt: "desc" }, skip: (Math.max(1, page) - 1) * take, take, include: publicInclude }),
    db.review.count({ where }),
  ]);
  return { reviews: rows.map(toPublic), total, pages: Math.max(1, Math.ceil(total / take)) };
}

/** Recent good reviews with a comment, across live kitchens, for the homepage. */
export async function latestReviews(take = 6) {
  const rows = await db.review.findMany({
    where: { hidden: false, rating: { gte: 4 }, comment: { not: "" }, vendor: { status: "APPROVED" } },
    orderBy: { createdAt: "desc" },
    take,
    include: { ...publicInclude, vendor: { select: { slug: true, kitchenName: true } } },
  });
  return rows.map((r) => ({ ...toPublic(r), kitchen: r.vendor }));
}

/** Average and count of all public reviews, for the homepage. Real reviews only. */
export async function reviewSummary() {
  const agg = await db.review.aggregate({
    where: { hidden: false, vendor: { status: "APPROVED" } },
    _avg: { rating: true },
    _count: true,
  });
  return { average: Math.round((agg._avg.rating ?? 0) * 10) / 10, count: agg._count };
}

export async function setReviewHidden(reviewId: string, hidden: boolean) {
  const review = await db.review.update({ where: { id: reviewId }, data: { hidden } });
  await refreshRating(review.vendorId);
}

/** Hidden reviews don't count towards a kitchen's rating. */
async function refreshRating(vendorId: string) {
  const agg = await db.review.aggregate({ where: { vendorId, hidden: false }, _avg: { rating: true }, _count: true });
  await db.vendor.update({ where: { id: vendorId }, data: { ratingAvg: agg._avg.rating ?? 0, ratingCount: agg._count } });
}
