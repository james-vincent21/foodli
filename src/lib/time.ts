export const APP_TIMEZONE = "Europe/London";

/** "2026-12-20" for an instant, in the platform's timezone. */
export function localDateKey(date: Date, timeZone = APP_TIMEZONE) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** Midnight UTC of the local calendar day, for @db.Date columns. */
export function localDay(date: Date, timeZone = APP_TIMEZONE) {
  return new Date(`${localDateKey(date, timeZone)}T00:00:00.000Z`);
}

export function formatDateTime(date: Date | string, timeZone = APP_TIMEZONE) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(date));
}

export function formatDate(date: Date | string, timeZone = "UTC") {
  return new Intl.DateTimeFormat("en-GB", { timeZone, day: "numeric", month: "short", year: "numeric" }).format(
    new Date(date),
  );
}

/** Parses a datetime-local value ("2026-12-20T19:30") as platform-local time. */
export function parseLocalDateTime(value: string, timeZone = APP_TIMEZONE) {
  const asUtc = new Date(`${value}:00.000Z`);
  if (Number.isNaN(asUtc.getTime())) return null;
  // Offset of the timezone at that moment, e.g. +01:00 for London in summer.
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(asUtc);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
  return new Date(asUtc.getTime() - (shown - asUtc.getTime()));
}
