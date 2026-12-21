import type { Metadata } from "next";
import { currencySymbol } from "@/lib/money";
import { ActionButton } from "@/components/ui/action-button";
import { Money, PageHeader, Pill } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { formatDate } from "@/lib/time";
import { saveSlotAction, setBookingDisabledAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";

export const metadata: Metadata = { title: "Promotions" };
const TONE = { ACTIVE: "green", PENDING_PAYMENT: "amber", DISABLED: "zinc", CANCELLED: "zinc" } as const;

function SlotFields({ slot }: { slot?: { name: string; description: string; durationDays: number; price: number; active: boolean; sortOrder: number } }) {
  return (
    <>
      <label className="text-sm"><span className="label">Name</span><input name="name" required defaultValue={slot?.name} placeholder="Homepage featured #4" className="field h-10" /></label>
      <label className="text-sm"><span className="label">Days per booking</span><input name="durationDays" type="number" min={1} required defaultValue={slot?.durationDays ?? 7} className="field h-10 w-24" /></label>
      <label className="text-sm"><span className="label">Price ({currencySymbol()})</span><input name="price" type="number" min={1} step="0.01" required defaultValue={slot ? slot.price / 100 : undefined} className="field h-10 w-28" /></label>
      <label className="text-sm"><span className="label">Order</span><input name="sortOrder" type="number" min={0} defaultValue={slot?.sortOrder ?? 0} className="field h-10 w-20" /></label>
      <label className="min-w-56 flex-1 text-sm"><span className="label">Description</span><input name="description" defaultValue={slot?.description} className="field h-10" /></label>
      <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={slot?.active ?? true} className="size-4 accent-brand" /> On sale</label>
    </>
  );
}

export default async function AdminPromotionsPage() {
  await requireAdmin();
  const [slots, bookings] = await Promise.all([
    db.promotionSlot.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    db.promotionBooking.findMany({ where: { status: { not: "CANCELLED" } }, orderBy: { startDate: "desc" }, take: 100, include: { slot: true, vendor: { select: { kitchenName: true } } } }),
  ]);
  return (
    <>
      <PageHeader title="Promotions" description="Paid homepage slots. One kitchen per slot at a time: the system blocks overlapping dates." />
      <div className="space-y-3">
        {slots.map((s) => (
          <ActionForm key={s.id} action={saveSlotAction} className="card flex flex-wrap items-end gap-3 p-4">
            <input type="hidden" name="id" value={s.id} />
            <SlotFields slot={s} />
            <SubmitButton size="sm" variant="outline">Save</SubmitButton>
          </ActionForm>
        ))}
        <ActionForm action={saveSlotAction} resetOnSuccess className="card flex flex-wrap items-end gap-3 border-dashed p-4">
          <SlotFields />
          <SubmitButton size="sm">Add slot</SubmitButton>
        </ActionForm>
      </div>
      <section className="card mt-6 overflow-x-auto p-5">
        <h2 className="font-display text-lg font-semibold">Bookings</h2>
        <table className="rtable mt-3 w-full min-w-[640px] text-sm">
          <thead className="text-left text-xs uppercase tracking-wider text-muted"><tr><th className="py-2">Kitchen</th><th>Slot</th><th>Dates</th><th className="text-right">Paid</th><th>Status</th><th /></tr></thead>
          <tbody className="divide-y divide-line">
            {bookings.map((b) => (
              <tr key={b.id}>
                <td className="py-2 font-medium">{b.vendor.kitchenName}</td>
                <td data-label="Slot">{b.slot.name}</td>
                <td data-label="Dates">{formatDate(b.startDate)} – {formatDate(b.endDate)}</td>
                <td data-label="Paid" className="text-right"><Money value={b.amount} /></td>
                <td data-label="Status"><Pill tone={TONE[b.status]}>{b.status.replace("_", " ").toLowerCase()}</Pill></td>
                <td className="text-right">
                  {b.status === "ACTIVE" && <ActionButton variant="ghost" action={setBookingDisabledAction.bind(null, b.id, true)} confirm="Disable this booking? The kitchen leaves the slot now. Refunds are handled separately.">Disable</ActionButton>}
                  {b.status === "DISABLED" && b.paidAt && <ActionButton variant="ghost" action={setBookingDisabledAction.bind(null, b.id, false)}>Re-enable</ActionButton>}
                </td>
              </tr>
            ))}
            {bookings.length === 0 && <tr><td colSpan={6} className="py-3 text-muted">No bookings yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
