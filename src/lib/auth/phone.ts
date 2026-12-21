/**
 * UK numbers become E.164: 07700 900123, 447700900123 and +44 7700 900123 all give +447700900123.
 * Landlines (01…, 02…, 03…) are accepted too, for kitchens. Any other number must be typed with its
 * country code (+…).
 */
export function normalizePhone(input: string) {
  const digits = input.replace(/[^\d+]/g, "").replace(/^00/, "+");
  const national = digits.match(/^(?:\+?44)?0?([1237]\d{9})$/)?.[1];
  if (national) return `+44${national}`;
  if (/^\+[1-9]\d{9,14}$/.test(digits) && !digits.startsWith("+44")) return digits;
  return null;
}

export const PHONE_EXAMPLE = "07700 900123";

export function phoneToPlaceholderEmail(phone: string) {
  return `${phone.replace(/\D/g, "")}@phone.foodli.local`;
}
