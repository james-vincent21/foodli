import { CircleAlert, CircleCheck, PlugZap } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { DeliveryActions } from "@/components/delivery/delivery-actions";
import { DeliveryPill, DELIVERY_LABEL } from "@/components/delivery/delivery-bits";
import { ActionButton } from "@/components/ui/action-button";
import { EmptyState, Money, PageHeader, Pill, Skeleton, Stat } from "@/components/ui/bits";
import { CopyButton } from "@/components/ui/copy-button";
import { ActionForm, Field, SubmitButton } from "@/components/ui/form";
import { formatDateTime } from "@/lib/time";
import { bookDeliveryAction, saveDeliverySettingsAction, syncDeliveriesAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { parcelo, ParceloError, parceloApiUrl, parceloConfigured, parceloTestMode, PARCEL_TYPES } from "@/server/delivery/parcelo";
import { env } from "@/server/env";
import { deliveryDashboard } from "@/server/services/delivery";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Delivery partner" };

const BOOK_ON_LABEL = {
  ACCEPTED: "When the cook accepts the order",
  PREPARING: "When the cook starts cooking",
  READY: "When the food is ready",
  MANUAL: "Only when staff press “Book rider”",
} as const;

const PARCEL_LABEL = { DOCUMENT: "Document", SMALL: "Small", MEDIUM: "Medium", FRAGILE: "Fragile" } as const;

export default async function AdminDeliveryPage() {
  await requireAdmin();
  const [s, dash] = await Promise.all([getSettings(), deliveryDashboard()]);
  const configured = parceloConfigured();
  const webhookUrl = `${env.appUrl}/api/v1/webhooks/parcelo`;
  const charges = dash.active.reduce((sum, d) => sum + (d.chargePence ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Delivery partner"
        description="Parcelo’s riders collect each kitchen’s food and bring it to the customer. Orders move along by themselves as the rider picks up and delivers."
        actions={configured && <ActionButton action={syncDeliveriesAction}>Sync now</ActionButton>}
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="grid gap-3 sm:grid-cols-4">
            <Stat label="Live deliveries" value={dash.active.length} tone="brand" />
            <Stat label="Delivered (30 days)" value={dash.counts.DELIVERED ?? 0} />
            <Stat label="Need attention" value={dash.attention.length} />
            <Stat label="Parcelo charges, live" value={<Money value={charges} currency="GBP" />} hint="What Parcelo bills Foodli" />
          </section>

          {dash.attention.length > 0 && (
            <section className="card border-danger/30 p-5">
              <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><CircleAlert className="size-5 text-danger" aria-hidden /> Needs attention</h2>
              <p className="mt-1 text-sm text-muted">These parts are waiting for a rider. Fix the problem and book again, or deliver them another way.</p>
              <ul className="mt-3 divide-y divide-line">
                {dash.attention.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <Link href={`/admin/orders/${d.vendorOrder.order.code}`} className="font-semibold hover:text-brand">{d.vendorOrder.order.code}</Link> · {d.vendorOrder.vendor.kitchenName}
                      <p className="text-danger">{d.error ?? d.cancelReason}</p>
                    </div>
                    <ActionButton variant="primary" action={bookDeliveryAction.bind(null, d.vendorOrder.id)}>Book again</ActionButton>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="card overflow-x-auto">
            <h2 className="p-5 pb-2 font-display text-lg font-semibold">Live deliveries</h2>
            {dash.active.length === 0 ? (
              <div className="p-5 pt-0"><EmptyState title="No deliveries on the road" icon={PlugZap}>When a kitchen’s order is booked with Parcelo it shows here until it is delivered.</EmptyState></div>
            ) : (
              <table className="rtable w-full min-w-[820px] text-sm">
                <thead className="border-y border-line text-left text-xs uppercase tracking-wider text-muted">
                  <tr><th className="p-3">Order</th><th>Kitchen → customer</th><th>Status</th><th>Rider</th><th>Charge</th><th className="p-3">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {dash.active.map((d) => (
                    <tr key={d.id} className="align-top">
                      <td className="p-3">
                        <Link href={`/admin/orders/${d.vendorOrder.order.code}`} className="font-semibold hover:text-brand">{d.vendorOrder.order.code}</Link>
                        <p className="text-xs text-muted">{d.trackingUrl && d.trackingCode ? <a href={d.trackingUrl} target="_blank" rel="noreferrer" className="text-brand">{d.trackingCode}</a> : "Not booked yet"}</p>
                      </td>
                      <td data-label="Route" className="py-3">{d.vendorOrder.vendor.kitchenName}<p className="text-xs text-muted">to {d.vendorOrder.order.recipient}, {d.vendorOrder.order.zoneName}</p></td>
                      <td data-label="Status" className="py-3"><DeliveryPill status={d.status} test={d.test} />{d.error && <p className="mt-1 max-w-48 text-xs text-danger">{d.error}</p>}</td>
                      <td data-label="Rider" className="py-3">{d.riderName ?? <span className="text-muted">–</span>}{d.riderPhone && <p className="text-xs text-muted">{d.riderPhone}</p>}</td>
                      <td data-label="Charge" className="py-3">{d.chargePence != null ? <Money value={d.chargePence} currency="GBP" /> : "–"}{d.codPence > 0 && <p className="text-xs text-muted">collects <Money value={d.codPence} currency="GBP" /></p>}</td>
                      <td className="p-3"><DeliveryActions d={d} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Recent updates</h2>
            {dash.events.length === 0 ? (
              <p className="mt-2 text-sm text-muted">Nothing yet.</p>
            ) : (
              <ol className="mt-3 space-y-2 border-l-2 border-line pl-4 text-sm">
                {dash.events.map((e) => (
                  <li key={e.id}>
                    <span className="font-medium">{DELIVERY_LABEL[e.status]}</span> · {e.delivery.vendorOrder.order.code}
                    {e.delivery.trackingCode && <span className="text-muted"> ({e.delivery.trackingCode})</span>}
                    <span className="block text-xs text-muted">{formatDateTime(e.createdAt)} · {SOURCE[e.source] ?? e.source}{e.note ? ` · ${e.note}` : ""}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">Parcelo connection</h2>
            <Suspense fallback={<Skeleton className="mt-3 h-12" />}>
              <Connection />
            </Suspense>
            <dl className="mt-4 space-y-3 text-sm">
              <div><dt className="label">API</dt><dd className="break-all font-mono text-xs">{parceloApiUrl()}</dd></div>
              <div>
                <dt className="label">Webhook URL (give this to Parcelo)</dt>
                <dd className="flex items-start gap-2"><span className="break-all font-mono text-xs">{webhookUrl}</span><CopyButton value={webhookUrl} /></dd>
              </div>
              <div className="flex justify-between"><dt>Webhook secret</dt><dd>{process.env.PARCELO_WEBHOOK_SECRET ? <Pill tone="green">Set</Pill> : <Pill tone="amber">Missing: updates come only by polling</Pill>}</dd></div>
            </dl>
            {!configured && (
              <div className="mt-4 rounded-xl bg-cream-soft p-3 text-xs">
                Ask Parcelo for partner API keys, then add them to the server’s <code>.env</code>:
                <pre className="mt-2 overflow-x-auto rounded-lg bg-ink p-2 text-[11px] text-white">{`PARCELO_CLIENT_ID=pc_live_…\nPARCELO_CLIENT_SECRET=pcs_…\nPARCELO_WEBHOOK_SECRET=whsec_…`}</pre>
                Restart the app and the worker afterwards.
              </div>
            )}
          </section>

          <section className="card p-5">
            <h2 className="font-display text-lg font-semibold">How Foodli delivers</h2>
            <ActionForm action={saveDeliverySettingsAction} className="mt-4 space-y-4">
              <fieldset className="space-y-2 text-sm">
                <legend className="label">Riders</legend>
                <label className="flex items-start gap-2"><input type="radio" name="deliveryProvider" value="OWN" defaultChecked={s.deliveryProvider === "OWN"} className="mt-1 accent-brand" /> <span><strong>Our own delivery team</strong><span className="block text-xs text-muted">Staff assign riders on each order.</span></span></label>
                <label className="flex items-start gap-2"><input type="radio" name="deliveryProvider" value="PARCELO" defaultChecked={s.deliveryProvider === "PARCELO"} disabled={!configured} className="mt-1 accent-brand" /> <span><strong>Parcelo</strong><span className="block text-xs text-muted">A Parcelo rider is booked for each kitchen automatically.</span></span></label>
              </fieldset>
              <Field label="Book the rider">
                <select name="parceloBookOn" defaultValue={s.parceloBookOn} className="field">
                  {Object.entries(BOOK_ON_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Parcel size" hint="Small fits a bag of meals.">
                  <select name="parceloParcelType" defaultValue={s.parceloParcelType} className="field">
                    {PARCEL_TYPES.map((t) => <option key={t} value={t}>{PARCEL_LABEL[t]}</option>)}
                  </select>
                </Field>
                <Field label="Weight (grams)">
                  <input name="parceloWeightGrams" type="number" min={1} max={25000} defaultValue={s.parceloWeightGrams} className="field" />
                </Field>
              </div>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" name="parceloCollectCod" defaultChecked={s.parceloCollectCod} className="mt-1 accent-brand" />
                <span>Rider collects cash for cash-on-delivery orders<span className="block text-xs text-muted">Parcelo collects in pounds, so this applies when the shop currency is GBP (now {s.currency}). Limit £500 per parcel.</span></span>
              </label>
              <SubmitButton>Save</SubmitButton>
            </ActionForm>
          </section>
        </aside>
      </div>
    </>
  );
}

const SOURCE: Record<string, string> = { WEBHOOK: "Parcelo webhook", POLL: "Checked with Parcelo", BOOKING: "Booking", STAFF: "Staff" };

async function Connection() {
  if (!parceloConfigured()) {
    return <p className="mt-3 flex items-center gap-2 text-sm text-muted"><CircleAlert className="size-4" aria-hidden /> Not connected</p>;
  }
  const me = await parcelo.me().catch((err: unknown) => ({ error: err instanceof ParceloError ? err.message : "Couldn't reach Parcelo." }));
  if ("error" in me) {
    return <p className="mt-3 flex items-start gap-2 text-sm text-danger"><CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {me.error}</p>;
  }
  return (
    <div className="mt-3 text-sm">
      <p className="flex items-center gap-2 font-semibold text-lime-deep"><CircleCheck className="size-4" aria-hidden /> Connected as {me.name}</p>
      <p className="mt-1">
        {me.mode === "test" || parceloTestMode() ? (
          <Pill tone="amber">Test mode: no real riders, use “Simulate” to move parcels</Pill>
        ) : (
          <Pill tone="green">Live: real riders</Pill>
        )}
      </p>
    </div>
  );
}
