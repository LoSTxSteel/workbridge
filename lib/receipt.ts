// Reads the useful bits out of a scanned receipt's text (from the phone's text reader).
// Pure so it can be checked against sample receipts. Everything it finds is a guess the worker checks before saving.

export type ReceiptGuess = { amount?: string; date?: string; supplier?: string; category?: string; description?: string };

// Shops trades use a lot, and the expense category each one usually means.
const SHOPS: [RegExp, string, string][] = [
  [/\bshell\b/i, "Shell", "Fuel"], [/\bbp\b/i, "BP", "Fuel"], [/\besso\b/i, "Esso", "Fuel"], [/\btexaco\b/i, "Texaco", "Fuel"],
  [/\bjet\b/i, "Jet", "Fuel"], [/\bgulf\b/i, "Gulf", "Fuel"], [/\bapplegreen\b/i, "Applegreen", "Fuel"], [/\bmfg\b/i, "MFG", "Fuel"],
  [/screwfix/i, "Screwfix", "Materials"], [/toolstation/i, "Toolstation", "Materials"], [/travis\s*perkins/i, "Travis Perkins", "Materials"],
  [/jewson/i, "Jewson", "Materials"], [/selco/i, "Selco", "Materials"], [/\bb\s*&\s*q\b|\bb and q\b/i, "B&Q", "Materials"], [/wickes/i, "Wickes", "Materials"],
  [/howdens/i, "Howdens", "Materials"], [/buildbase/i, "Buildbase", "Materials"], [/huws\s*gray/i, "Huws Gray", "Materials"], [/\bcef\b/i, "CEF", "Materials"],
  [/halfords/i, "Halfords", "Vehicle repairs"], [/kwik\s*fit/i, "Kwik Fit", "Vehicle repairs"], [/euro\s*car\s*parts/i, "Euro Car Parts", "Vehicle repairs"],
  [/tesco/i, "Tesco", "Food and subsistence"], [/sainsbury/i, "Sainsbury's", "Food and subsistence"], [/\basda\b/i, "Asda", "Food and subsistence"],
  [/morrisons/i, "Morrisons", "Food and subsistence"], [/greggs/i, "Greggs", "Food and subsistence"], [/mcdonald/i, "McDonald's", "Food and subsistence"],
  [/costa/i, "Costa", "Food and subsistence"], [/subway/i, "Subway", "Food and subsistence"],
  [/premier\s*inn/i, "Premier Inn", "Travel and parking"], [/travelodge/i, "Travelodge", "Travel and parking"], [/parking|ncp\b|ringgo/i, "", "Travel and parking"],
];
const FUEL_WORDS = /\b(diesel|unleaded|petrol|super unl|fuel|pump\s*\d|litres?|ltrs?)\b/i;
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

const money = (s: string) => [...s.matchAll(/£?\s?(\d{1,5})[.,](\d{2})(?!\d)/g)].map((m) => Number(`${m[1]}.${m[2]}`));

/** The total paid: a "total / amount due / balance / card" line, else the biggest amount on the receipt. */
export function findTotal(text: string): number | undefined {
  const lines = text.split(/\n+/);
  const pick = (re: RegExp) => {
    for (const l of lines) if (re.test(l) && !/sub\s*-?\s*total|vat|tax|change|saving|discount/i.test(l)) { const a = money(l); if (a.length) return a[a.length - 1]; }
    return undefined;
  };
  return pick(/\b(grand\s+)?total\b|amount\s+due|balance\s+due|to\s+pay/i) ?? pick(/\b(visa|mastercard|debit|credit|card|contactless|amount)\b/i) ?? (money(text).length ? Math.max(...money(text)) : undefined);
}

/** The receipt's date as YYYY-MM-DD: 17/12/2026, 17-12-26, 17.12.2026 or 17 Dec 2026. UK order (day first). */
export function findDate(text: string, today: string): string | undefined {
  const ok = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    if (m < 1 || m > 12 || d < 1 || d > 31) return undefined;
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const ageDays = (Date.parse(today) - Date.parse(iso)) / 86_400_000;
    return ageDays >= -1 && ageDays <= 400 ? iso : undefined; // not in the future, not over a year old
  };
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})\b/g)) { const r = ok(+m[3], +m[2], +m[1]); if (r) return r; }
  for (const m of text.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+([a-z]{3,9})\.?,?\s+(\d{2}|\d{4})\b/gi)) {
    const mon = MONTHS[m[2].toLowerCase().slice(0, m[2].toLowerCase().startsWith("sept") ? 4 : 3)];
    if (mon) { const r = ok(+m[3], mon, +m[1]); if (r) return r; }
  }
  return undefined;
}

export function readReceipt(text: string, today: string): ReceiptGuess {
  const out: ReceiptGuess = {};
  const total = findTotal(text);
  if (total !== undefined && total > 0 && total < 100000) out.amount = total.toFixed(2);
  out.date = findDate(text, today);
  const shop = SHOPS.find(([re]) => re.test(text));
  if (shop) {
    if (shop[1]) out.supplier = shop[1];
    out.category = shop[2];
  } else {
    // First line with a few letters is usually the shop name.
    const first = text.split(/\n+/).map((l) => l.replace(/[^\p{L}\p{N} &'.-]/gu, "").trim()).find((l) => (l.match(/\p{L}/gu) ?? []).length >= 3);
    if (first) out.supplier = first.slice(0, 60).split(" ").map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(" ");
  }
  if (FUEL_WORDS.test(text)) out.category = "Fuel";
  out.description = out.category === "Fuel" ? `Fuel${out.supplier ? ` at ${out.supplier}` : ""}`
    : out.category === "Materials" ? `Materials${out.supplier ? ` from ${out.supplier}` : ""}`
    : out.supplier ? `${out.supplier} receipt` : undefined;
  return out;
}
