"use client";

import { cart, useCart, type CartLine } from "./cart-store";

export function AddToCart({ line, disabled }: { line: Omit<CartLine, "quantity">; disabled?: boolean }) {
  const { lines } = useCart();
  const inCart = lines.find((l) => l.menuItemId === line.menuItemId);

  if (disabled) return null;

  if (!inCart) {
    return (
      <button
        type="button"
        onClick={() => cart.add(line)}
        className="h-9 rounded-full bg-brand px-4 text-sm font-semibold text-white transition hover:bg-brand-dark"
      >
        Add
      </button>
    );
  }
  return <QuantityStepper menuItemId={line.menuItemId} quantity={inCart.quantity} name={line.name} />;
}

export function QuantityStepper({ menuItemId, quantity, name }: { menuItemId: string; quantity: number; name: string }) {
  return (
    <div className="flex items-center rounded-full border border-line bg-white">
      <button type="button" aria-label={`One less ${name}`} onClick={() => cart.setQuantity(menuItemId, quantity - 1)} className="grid size-9 place-items-center rounded-full text-lg hover:bg-brand-soft">
        −
      </button>
      <span className="w-7 text-center text-sm font-semibold tabular-nums" aria-live="polite">{quantity}</span>
      <button type="button" aria-label={`One more ${name}`} onClick={() => cart.setQuantity(menuItemId, quantity + 1)} className="grid size-9 place-items-center rounded-full text-lg hover:bg-brand-soft">
        +
      </button>
    </div>
  );
}
