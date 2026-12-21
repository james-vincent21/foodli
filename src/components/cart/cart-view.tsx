"use client";

import { ShoppingCart, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { quoteCartAction } from "@/server/actions/customer";
import { QuantityStepper } from "./add-to-cart";
import { cart, useCart } from "./cart-store";

type Quote = Awaited<ReturnType<typeof quoteCartAction>>;

export function useQuote(zoneId?: string | null) {
  const { lines } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const key = JSON.stringify(lines.map((l) => [l.menuItemId, l.quantity])) + (zoneId ?? "");
  useEffect(() => {
    let live = true;
    if (lines.length === 0) {
      setQuote(null); // eslint-disable-line react-hooks/set-state-in-effect -- reset when the cart empties
      return;
    }
    quoteCartAction(lines.map((l) => ({ menuItemId: l.menuItemId, quantity: l.quantity })), zoneId).then((q) => live && setQuote(q));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key covers lines and zone
  }, [key]);
  return quote;
}

export function CartView() {
  const { lines, count } = useCart();
  const quote = useQuote();
  const problems = new Map(quote?.lines.filter((l) => l.problem).map((l) => [l.menuItemId, l.problem]) ?? []);
  const prices = new Map(quote?.lines.map((l) => [l.menuItemId, l.price]) ?? []);
  // Lines that no longer exist at all.
  const missing = quote ? lines.filter((l) => !quote.lines.some((q) => q.menuItemId === l.menuItemId)) : [];

  if (count === 0) {
    return (
      <EmptyState title="Your cart is empty" icon={ShoppingCart}>
        <p>Add dishes from one or several kitchens, then check out once.</p>
        <ButtonLink href="/search" className="mt-5">Browse kitchens</ButtonLink>
      </EmptyState>
    );
  }

  const groups = [...new Set(lines.map((l) => l.vendorId))].map((vendorId) => lines.filter((l) => l.vendorId === vendorId));
  const itemsTotal = lines.reduce((s, l) => s + (prices.get(l.menuItemId) ?? l.price) * l.quantity, 0);
  const blocked = problems.size > 0 || missing.length > 0;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
      <div className="space-y-5">
        {groups.map((g) => (
          <section key={g[0].vendorId} className="card p-5">
            <Link href={`/kitchens/${g[0].vendorSlug}`} className="font-display text-lg font-semibold hover:text-brand">
              {g[0].kitchenName}
            </Link>
            <ul className="mt-3 divide-y divide-line">
              {g.map((l) => {
                const problem = problems.get(l.menuItemId) ?? (missing.includes(l) ? "No longer on the menu" : null);
                return (
                  <li key={l.menuItemId} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{l.name}</p>
                      <p className="text-sm text-muted">{formatMoney(prices.get(l.menuItemId) ?? l.price)} each</p>
                      {problem && <p className="mt-1 text-sm font-medium text-brand-dark">{problem}. Remove it to continue.</p>}
                    </div>
                    <QuantityStepper menuItemId={l.menuItemId} quantity={l.quantity} name={l.name} />
                    <span className="w-20 text-right font-semibold tabular-nums">{formatMoney((prices.get(l.menuItemId) ?? l.price) * l.quantity)}</span>
                    <button type="button" onClick={() => cart.remove(l.menuItemId)} className="text-sm text-muted hover:text-brand" aria-label={`Remove ${l.name}`}><X aria-hidden className="size-4" /></button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
      <aside className="card h-fit p-5 lg:sticky lg:top-24">
        <h2 className="font-display text-lg font-semibold">Summary</h2>
        <dl className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between"><dt>Items ({count})</dt><dd className="tabular-nums">{formatMoney(itemsTotal)}</dd></div>
          <div className="flex justify-between text-muted"><dt>Delivery</dt><dd>Set by your zone at checkout</dd></div>
          <div className="text-muted">{groups.length > 1 ? `${groups.length} kitchens, one payment, one delivery fee.` : null}</div>
        </dl>
        <ButtonLink href={blocked ? "/cart" : "/checkout"} aria-disabled={blocked} className={`mt-5 w-full ${blocked ? "pointer-events-none opacity-50" : ""}`}>
          Go to checkout
        </ButtonLink>
        <button type="button" onClick={() => cart.clear()} className="mt-3 w-full text-center text-sm text-muted hover:text-brand">
          Empty cart
        </button>
      </aside>
    </div>
  );
}
