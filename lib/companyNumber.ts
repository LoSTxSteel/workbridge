/**
 * A UK Companies House number in its standard form, or null if it can't be one.
 * 8 digits (England & Wales, short ones padded: 1234567 → 01234567), or 2 letters + 6 digits (SC, NI, OC, SO, NC, ...).
 */
export function normaliseCompanyNumber(raw: string): string | null {
  const s = raw.toUpperCase().replace(/[\s-]/g, "");
  if (/^\d{1,8}$/.test(s)) return s.padStart(8, "0") === "00000000" ? null : s.padStart(8, "0");
  if (/^[A-Z]{2}\d{6}$/.test(s)) return s;
  return null;
}
