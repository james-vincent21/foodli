"use client";

import { useSyncExternalStore } from "react";

/** The cart lives in localStorage so it survives reloads and works before sign-in. */
export type CartLine = {
  menuItemId: string;
  vendorId: string;
  vendorSlug: string;
  kitchenName: string;
  name: string;
  price: number; // minor units, display only; the server re-prices at checkout
  quantity: number;
};

const KEY = "foodli-cart-v1";
const listeners = new Set<() => void>();
let cache: CartLine[] | null = null;
const EMPTY: CartLine[] = [];

function read(): CartLine[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(cache)) cache = [];
  } catch {
    cache = [];
  }
  return cache!;
}

function write(lines: CartLine[]) {
  cache = lines;
  localStorage.setItem(KEY, JSON.stringify(lines));
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      cache = null;
      listeners.forEach((l) => l());
    }
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  return {
    lines,
    count: lines.reduce((s, l) => s + l.quantity, 0),
    total: lines.reduce((s, l) => s + l.price * l.quantity, 0),
  };
}

export const cart = {
  add(line: Omit<CartLine, "quantity">, quantity = 1) {
    const lines = read();
    const existing = lines.find((l) => l.menuItemId === line.menuItemId);
    write(
      existing
        ? lines.map((l) => (l === existing ? { ...l, quantity: Math.min(l.quantity + quantity, 50) } : l))
        : [...lines, { ...line, quantity }],
    );
  },
  setQuantity(menuItemId: string, quantity: number) {
    write(
      quantity <= 0
        ? read().filter((l) => l.menuItemId !== menuItemId)
        : read().map((l) => (l.menuItemId === menuItemId ? { ...l, quantity: Math.min(quantity, 50) } : l)),
    );
  },
  remove(menuItemId: string) {
    write(read().filter((l) => l.menuItemId !== menuItemId));
  },
  clear() {
    write([]);
  },
};
