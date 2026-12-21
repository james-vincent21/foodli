import type { Metadata } from "next";
import { Money, PageHeader, Stat } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { formatDate } from "@/lib/time";
import { payoutAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { allVendorBalances } from "@/server/services/payouts";

export const metadata: Metadata = { title: "Payouts" };

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const [balances, recent] = await Promise.all([
    allVendorBalances(),
    db.payout.findMany({ orderBy: { paidAt: "desc" }, take: 30, include: { vendor: { select: { kitchenName: true } }, recordedBy: { select: { name: true } } } }),
  ]);
  const owed = balances.reduce((s, b) => s + Math.max(b.balance, 0), 0);
  return (
    <>
      <PageHeader title="Payouts" description="A kitchen's balance is what its delivered orders earned after commission and platform charges, minus payouts already made. Pay them (bank transfer…) then record it here." />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Stat label="Owed to kitchens" value={<Money value={owed} />} tone="brand" />
        <Stat label="Kitchens with a balance" value={balances.filter((b) => b.balance > 0).length} />
        <Stat label="Paid out (all time)" value={<Money value={balances.reduce((s, b) => s + b.totalPaid, 0)} />} />
      </div>
      <div className="card overflow-x-auto">
        <table className="rtable w-full min-w-[860px] text-sm">
          <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
            <tr><th className="p-3">Kitchen</th><th className="text-right">Earned</th><th className="text-right">Paid</th><th className="text-right">Balance</th><th className="pl-6">Record a payout</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {balances.map((b) => (
              <tr key={b.id}>
                <td className="p-3"><span className="font-semibold">{b.kitchenName}</span><span className="block text-xs text-muted">{b.cookName} · {b.phone}{b.lastPayout ? ` · last paid ${formatDate(b.lastPayout)}` : ""}</span></td>
                <td data-label="Earned" className="text-right"><Money value={b.totalEarned} /></td>
                <td data-label="Paid" className="text-right"><Money value={b.totalPaid} /></td>
                <td data-label="Balance" className="text-right font-semibold"><Money value={b.balance} /></td>
                <td data-label="Pay" className="py-2 pl-6 pr-3">
                  {b.balance > 0 ? (
                    <ActionForm action={payoutAction} resetOnSuccess className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="vendorId" value={b.id} />
                      <input name="amount" type="number" step="0.01" min={0.01} max={b.balance / 100} defaultValue={b.balance / 100} className="field h-9 w-28" aria-label="Amount" />
                      <input name="method" required placeholder="Bank transfer" className="field h-9 w-28" aria-label="Method" />
                      <input name="reference" placeholder="Txn ID" className="field h-9 w-28" aria-label="Reference" />
                      <SubmitButton size="sm">Mark paid</SubmitButton>
                    </ActionForm>
                  ) : <span className="text-xs text-muted">Nothing owed</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="card mt-6 p-5">
        <h2 className="font-display text-lg font-semibold">Recent payouts</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {recent.map((p) => (
            <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2">
              <span><span className="font-semibold">{p.vendor.kitchenName}</span> · {p.method}{p.reference ? ` · ${p.reference}` : ""}<span className="block text-xs text-muted">{formatDate(p.paidAt)}{p.recordedBy ? ` by ${p.recordedBy.name}` : ""}</span></span>
              <Money value={p.amount} />
            </li>
          ))}
          {recent.length === 0 && <li className="py-2 text-muted">No payouts yet.</li>}
        </ul>
      </section>
    </>
  );
}
