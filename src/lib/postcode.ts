/** UK postcodes. Shared by forms and the server. */

const UK_POSTCODE = /^[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}$/;

/** "e11bb", "E1  1BB" -> "E1 1BB"; null if it isn't the shape of a UK postcode. */
export function normalizeUkPostcode(input: string | null | undefined): string | null {
  const compact = (input ?? "").toUpperCase().replace(/\s+/g, "");
  if (!UK_POSTCODE.test(compact)) return null;
  return `${compact.slice(0, -3)} ${compact.slice(-3)}`;
}
