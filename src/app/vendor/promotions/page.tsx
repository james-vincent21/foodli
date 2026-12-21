import type { Metadata } from "next";
import { Money, PageHeader, Pill } from "@/components/ui/bits";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { formatDate, localDateKey } from "@/lib/time";
import { bookPromotionAction } from "@/server/actions/vendor";
import { getMyVendor } from "@/server/context";
import { db } from "@/server/db";
import { stripeEnabled } from "@/server/env";
import { slotsWithAvailability } from "@/server/services/promotions";

export const metadata: Metadata = { title: "Promotions" };

const TONE = { ACTIVE: "green", PENDING_PAYMENT: "amber", DISABLED: "zinc", CANCELLED: "zinc" } as const;

export default async function VendorPromotionsPage({ searchParams }: PageProps<"/vendor/promotions">) {
  const sp = await searchParams;
  const { vendor } = await getMyVendor();
  const [slots, mine] = await Promise.all([
    slotsWithAvailability(),
    db.promotionBooking.findMany({ where: { vendorId: vendor!.id, status: { not: "CANCELLED" } }, orderBy: { startDate: "desc" }, include: { slot: true } }),
  ]);
  const today = localDateKey(new Date());

  return (
    <>
      <PageHeader title="Promotions" description="Get featured on the foodli homepage. Pick a slot and a start date, then pay online. Your kitchen goes live in the slot on that date." />
      {sp.paid && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Payment received. Your booking is confirmed as soon as Stripe tells us (usually a few seconds).</p>}
      {sp.cancelled && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Payment was not completed, so the dates were released.</p>}
      {!stripeEnabled() && <p className="mb-4 rounded-xl bg-zinc-100 px-4 py-3 text-sm">Online payment isn’t switched on yet, so booking is unavailable. Contact the foodli team to be featured.</p>}

      <div className="grid gap-4 lg:grid-cols-2">
        {slots.map((slot) => (
          <section key={slot.id} className="card p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold">{slot.name}</h2>
                <p className="text-sm text-muted">{slot.description}</p>
              </div>
              <p className="text-right"><span className="font-display text-xl font-semibold"><Money value={slot.price} /></span><span className="block text-xs text-muted">for {slot.durationDays} days</span></p>
            </div>
            <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-muted">Already booked</p>
            {slot.bookings.length === 0 ? <p className="text-sm text-muted">Free from today.</p> : (
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {slot.bookings.map((b) => <li key={b.id}><Pill tone={b.vendorId === vendor!.id ? "green" : "zinc"}>{formatDate(b.startDate)} – {formatDate(b.endDate)}</Pill></li>)}
              </ul>
            )}
            <ActionForm action={bookPromotionAction} className="mt-4 flex flex-wrap items-end gap-3">
              <input type="hidden" name="slotId" value={slot.id} />
              <Field label="Start date">
                <input type="date" name="startDate" required min={today} defaultValue={today} className="field" />
              </Field>
              <SubmitButton pendingText="Opening payment…">Book and pay</SubmitButton>
            </ActionForm>
          </section>
        ))}
        {slots.length === 0 && <p className="text-sm text-muted">No promotion slots are on sale right now.</p>}
      </div>

      <section className="card mt-6 p-5">
        <h2 className="font-display text-lg font-semibold">Your bookings</h2>
        {mine.length === 0 ? <p className="mt-2 text-sm text-muted">No bookings yet.</p> : (
          <ul className="mt-3 divide-y divide-line text-sm">
            {mine.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span><span className="font-semibold">{b.slot.name}</span> · {formatDate(b.startDate)} – {formatDate(b.endDate)}</span>
                <span className="flex items-center gap-3"><Money value={b.amount} /><Pill tone={TONE[b.status]}>{b.status.replace("_", " ").toLowerCase()}</Pill></span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
