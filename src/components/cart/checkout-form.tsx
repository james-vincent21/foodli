"use client";

import { ShoppingCart } from "lucide-react";
import { useState, useTransition } from "react";

/** Earliest schedulable time shown in the picker: an hour from page load. The server checks each kitchen's notice. */
function minScheduleValue() {
  const d = new Date(Date.now() + 60 * 60_000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
import { AddressForm, type AddressValue, type CityOption } from "@/components/account/address-form";
import { EmptyState } from "@/components/ui/bits";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/money";
import { placeOrderAction } from "@/server/actions/customer";
import { cart, useCart } from "./cart-store";
import { useQuote } from "./cart-view";

type Address = AddressValue & { zone: { cityId: string; name: string; deliveryFee: number; city: { name: string } } };

export function CheckoutForm({
  addresses,
  cities,
  stripe,
  user,
  cancelledCode,
}: {
  addresses: Address[];
  cities: CityOption[];
  stripe: boolean;
  user: { name: string; phone: string | null };
  cancelledCode?: string;
}) {
  const { lines, count } = useCart();
  const [addressId, setAddressId] = useState(addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? "");
  const [adding, setAdding] = useState(addresses.length === 0);
  const [when, setWhen] = useState<"asap" | "later">("asap");
  const [at, setAt] = useState("");
  const [method, setMethod] = useState<"COD" | "STRIPE">("COD");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [minLocal] = useState(minScheduleValue);

  const address = addresses.find((a) => a.id === addressId);
  const quote = useQuote(address?.zoneId);
  const problems = quote?.lines.filter((l) => l.problem) ?? [];

  if (count === 0 && !pending) {
    return (
      <EmptyState title="Your cart is empty" icon={ShoppingCart}>
        <ButtonLink href="/search" className="mt-4">Browse kitchens</ButtonLink>
      </EmptyState>
    );
  }

  function submit() {
    setError(null);
    if (!addressId) return setError("Add a delivery address.");
    if (when === "later" && !at) return setError("Choose a delivery time.");
    start(async () => {
      const r = await placeOrderAction({
        items: lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })),
        addressId,
        scheduledFor: when === "later" ? new Date(at).toISOString() : null,
        paymentMethod: method,
      });
      if (!r.ok) return setError(r.error);
      cart.clear();
      window.location.assign(r.data!.redirectUrl);
    });
  }


  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        {cancelledCode && (
          <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Card payment for order {cancelledCode} was not completed, so it was not placed. Your cart is still here.
          </p>
        )}

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">1. Delivery address</h2>
          {addresses.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {addresses.map((a) => (
                <label key={a.id} className={cn("cursor-pointer rounded-xl border p-4 text-sm transition", a.id === addressId ? "border-brand bg-brand-soft" : "border-line hover:border-brand/40")}>
                  <input type="radio" name="address" value={a.id} checked={a.id === addressId} onChange={() => setAddressId(a.id)} className="sr-only" />
                  <span className="font-semibold">{a.label}</span>
                  <span className="mt-1 block text-muted">{a.recipient} · {a.phone}</span>
                  <span className="block text-muted">{a.line1}, {a.zone.name}, {a.zone.city.name}</span>
                  <span className="mt-1 block text-xs font-medium text-brand-deep">Delivery {formatMoney(a.zone.deliveryFee)}</span>
                </label>
              ))}
            </div>
          )}
          {adding ? (
            <div className="mt-5 rounded-xl border border-dashed border-line p-4">
              <AddressForm cities={cities} defaults={{ recipient: user.name, phone: user.phone ?? undefined }} onSaved={() => setAdding(false)} />
            </div>
          ) : (
            <button type="button" onClick={() => setAdding(true)} className="mt-4 text-sm font-semibold text-brand hover:underline">
              + Add a new address
            </button>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">2. Delivery time</h2>
          <div className="mt-4 flex flex-wrap gap-3">
            {(["asap", "later"] as const).map((w) => (
              <button key={w} type="button" onClick={() => setWhen(w)} className={cn("rounded-xl border px-4 py-3 text-sm font-medium", when === w ? "border-brand bg-brand-soft" : "border-line")}>
                {w === "asap" ? "As soon as possible" : "Schedule for later"}
              </button>
            ))}
          </div>
          {when === "asap" ? (
            <p className="mt-3 text-sm text-muted">Each kitchen starts cooking when it accepts, within its notice time.</p>
          ) : (
            <label className="mt-4 block max-w-xs">
              <span className="label">Deliver at</span>
              <input type="datetime-local" min={minLocal} value={at} onChange={(e) => setAt(e.target.value)} className="field" />
            </label>
          )}
        </section>

        <section className="card p-5">
          <h2 className="font-display text-lg font-semibold">3. Payment</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <PayOption active={method === "COD"} onClick={() => setMethod("COD")} title="Cash on delivery" body="Pay the rider when your food arrives." />
            <PayOption
              active={method === "STRIPE"}
              onClick={() => stripe && setMethod("STRIPE")}
              disabled={!stripe}
              title="Card (Stripe)"
              body={stripe ? "Pay securely online now." : "Not available right now."}
            />
          </div>
        </section>
      </div>

      <aside className="card h-fit p-5 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-semibold">Order summary</h2>
        <ul className="mt-4 space-y-2 text-sm">
          {(quote?.lines ?? []).map((l) => (
            <li key={l.menuItemId} className="flex justify-between gap-3">
              <span className={l.problem ? "text-brand-dark line-through" : ""}>{l.quantity}× {l.name}<span className="block text-xs text-muted">{l.kitchenName}</span></span>
              <span className="tabular-nums">{formatMoney(l.price * l.quantity)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><dt>Items</dt><dd className="tabular-nums">{quote ? formatMoney(quote.itemsTotal) : "…"}</dd></div>
          <div className="flex justify-between"><dt>Delivery{address ? ` to ${address.zone.name}` : ""}</dt><dd className="tabular-nums">{address ? formatMoney(address.zone.deliveryFee) : "–"}</dd></div>
          <div className="flex justify-between font-display text-lg font-semibold"><dt>Total</dt><dd className="tabular-nums">{quote && address ? formatMoney(quote.itemsTotal + address.zone.deliveryFee) : "…"}</dd></div>
        </dl>
        {problems.length > 0 && (
          <p className="mt-4 rounded-xl bg-brand-soft px-3 py-2 text-sm text-brand-dark">
            {problems.map((p) => `${p.name}: ${p.problem}`).join(". ")}. Update your cart or address.
          </p>
        )}
        {error && <p role="alert" className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p>}
        <Button size="lg" className="mt-5 w-full" disabled={pending || problems.length > 0 || !addressId} onClick={submit}>
          {pending ? "Placing order…" : method === "STRIPE" ? "Pay and place order" : "Place order"}
        </Button>
      </aside>
    </div>
  );
}

function PayOption({ active, onClick, title, body, disabled }: { active: boolean; onClick: () => void; title: string; body: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className={cn("rounded-xl border p-4 text-left text-sm transition disabled:opacity-50", active ? "border-brand bg-brand-soft" : "border-line hover:border-brand/40")}>
      <span className="font-semibold">{title}</span>
      <span className="mt-1 block text-muted">{body}</span>
    </button>
  );
}
