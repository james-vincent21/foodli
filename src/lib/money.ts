/** Money is stored in minor units (pence: £2.50 = 250). These helpers are safe on client and server. */

export const toMinor = (major: number) => Math.round(major * 100);
export const toMajor = (minor: number) => minor / 100;

const symbols: Record<string, string> = { BDT: "৳", GBP: "£", USD: "$", EUR: "€" };

/** The shop's currency. Admin can change it in Settings; prices are stored without one. */
export const DEFAULT_CURRENCY = "GBP";

export const currencySymbol = (currency = DEFAULT_CURRENCY) => symbols[currency] ?? currency;

export function formatMoney(minor: number, currency = DEFAULT_CURRENCY) {
  const major = minor / 100;
  const digits = Number.isInteger(major) ? 0 : 2;
  const n = major.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: 2 });
  return `${symbols[currency] ?? `${currency} `}${n}`;
}
