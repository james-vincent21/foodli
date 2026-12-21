import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/ui/action-button";
import { PageHeader, Pill } from "@/components/ui/bits";
import { ActionForm, SubmitButton } from "@/components/ui/form";
import { currencySymbol } from "@/lib/money";
import { deleteCityAction, deleteZoneAction, moveCityAction, saveCityAction, saveZoneAction } from "@/server/actions/admin";
import { requireAdmin } from "@/server/context";
import { db } from "@/server/db";
import { getSettings } from "@/server/settings";

export const metadata: Metadata = { title: "Cities & zones" };

export default async function AdminZonesPage() {
  await requireAdmin();
  const [cities, settings] = await Promise.all([
    db.city.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        _count: { select: { vendors: true } },
        zones: { orderBy: { name: "asc" }, include: { _count: { select: { vendorZones: true, orders: true } } } },
      },
    }),
    getSettings(),
  ]);
  const sym = currencySymbol(settings.currency);

  return (
    <>
      <PageHeader title="Cities & zones" description="Customers pick a zone at checkout, and the zone sets the delivery fee. Kitchens choose which zones they serve." />
      <div className="space-y-5">
        {cities.map((c, i) => (
          <section key={c.id} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-end gap-3">
              <ActionForm action={saveCityAction} className="flex min-w-0 flex-1 flex-wrap items-end gap-3">
                <input type="hidden" name="id" value={c.id} />
                <label className="w-full text-sm sm:w-64"><span className="label">City</span><input name="name" defaultValue={c.name} className="field h-10 font-semibold" /></label>
                <label className="flex h-10 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={c.active} className="size-4 accent-brand" /> Active</label>
                <SubmitButton size="sm" variant="outline" className="h-10">Save city</SubmitButton>
              </ActionForm>
              <div className="flex items-center gap-1">
                <ActionButton variant="ghost" action={moveCityAction.bind(null, c.id, "up")} className={i === 0 ? "invisible" : ""}><ArrowUp className="size-4" aria-label="Move up" /></ActionButton>
                <ActionButton variant="ghost" action={moveCityAction.bind(null, c.id, "down")} className={i === cities.length - 1 ? "invisible" : ""}><ArrowDown className="size-4" aria-label="Move down" /></ActionButton>
                <ActionButton variant="ghost" action={deleteCityAction.bind(null, c.id)} confirm={`Delete ${c.name} and its ${c.zones.length} zones?`}><Trash2 className="size-4" aria-label="Delete city" /></ActionButton>
              </div>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
              {c.zones.length} zones · {c._count.vendors} kitchens
              {!c.active && <Pill tone="zinc">hidden from customers</Pill>}
            </p>

            <div className="mt-4 hidden grid-cols-[minmax(0,1fr)_110px_64px_72px_auto] gap-3 px-1 text-xs font-semibold uppercase tracking-wider text-muted sm:grid">
              <span>Zone</span><span>Fee ({sym})</span><span>Active</span><span>Kitchens</span><span />
            </div>
            <ul className="mt-2 divide-y divide-line sm:mt-1 sm:divide-y-0">
              {c.zones.map((z) => (
                <li key={z.id} className="py-3 sm:py-1">
                  <div className="flex items-start gap-2">
                    <ActionForm action={saveZoneAction} className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_110px_64px_72px_auto] sm:gap-3">
                      <input type="hidden" name="id" value={z.id} />
                      <input type="hidden" name="cityId" value={c.id} />
                      <input name="name" defaultValue={z.name} aria-label="Zone name" className="field col-span-2 h-10 sm:col-span-1 sm:h-9" />
                      <label className="flex items-center gap-2 text-sm sm:block">
                        <span className="text-muted sm:hidden">Fee {sym}</span>
                        <input name="deliveryFee" type="number" min={0} step="0.01" defaultValue={z.deliveryFee / 100} aria-label={`Delivery fee (${sym})`} className="field h-10 w-24 sm:h-9 sm:w-full" />
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="checkbox" name="active" defaultChecked={z.active} className="size-4 accent-brand" aria-label="Active" />
                        <span className="sm:hidden">Active</span>
                      </label>
                      <span className="text-xs text-muted sm:text-sm">{z._count.vendorZones}<span className="sm:hidden"> kitchens</span></span>
                      <SubmitButton size="sm" variant="ghost">Save</SubmitButton>
                    </ActionForm>
                    <ActionButton variant="ghost" action={deleteZoneAction.bind(null, z.id)} confirm={`Delete the zone ${z.name}?`}><Trash2 className="size-4" aria-label={`Delete ${z.name}`} /></ActionButton>
                  </div>
                </li>
              ))}
            </ul>
            <ActionForm action={saveZoneAction} resetOnSuccess className="mt-3 flex flex-wrap items-end gap-3 border-t border-line pt-3">
              <input type="hidden" name="cityId" value={c.id} />
              <label className="min-w-0 flex-1 text-sm sm:max-w-64"><span className="label">New zone</span><input name="name" required placeholder="e.g. Bethnal Green" className="field h-10" /></label>
              <label className="text-sm"><span className="label">Fee ({sym})</span><input name="deliveryFee" required type="number" min={0} step="0.01" className="field h-10 w-28" /></label>
              <SubmitButton size="sm" className="h-10">Add zone</SubmitButton>
            </ActionForm>
          </section>
        ))}
        <section className="card p-4 sm:p-5">
          <h2 className="font-display text-lg font-semibold">Add a city</h2>
          <ActionForm action={saveCityAction} resetOnSuccess className="mt-3 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 text-sm sm:max-w-64"><span className="label">City name</span><input name="name" required placeholder="e.g. Hackney" className="field h-10" /></label>
            <SubmitButton size="sm" className="h-10">Add city</SubmitButton>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
