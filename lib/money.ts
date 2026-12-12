// Quote and invoice totals, worked out in whole pennies exactly like the database's document_totals view:
// each line is rounded, each line's VAT is rounded, then everything is added up.

export type Line = { description: string; quantity: number; unit_price: number; vat_rate: number };
export const VAT_RATES = [20, 5, 0] as const;

const pennies = (pounds: number) => Math.round(pounds * 100);

export function lineNet(l: Pick<Line, "quantity" | "unit_price">) {
  return Math.round(l.quantity * l.unit_price * 100 + Number.EPSILON) / 100;
}

/** With the reverse charge the VAT is still shown, but the customer pays it to HMRC, so it isn't in the total. */
export function totals(lines: Line[], reverseCharge = false) {
  let net = 0;
  let vat = 0;
  const byRate = new Map<number, number>();
  for (const l of lines) {
    const n = pennies(lineNet(l));
    const v = Math.round((n * l.vat_rate) / 100);
    net += n;
    vat += v;
    byRate.set(l.vat_rate, (byRate.get(l.vat_rate) ?? 0) + v);
  }
  return {
    net: net / 100,
    vat: vat / 100,
    total: (net + (reverseCharge ? 0 : vat)) / 100,
    vatByRate: [...byRate.entries()].filter(([, v]) => v > 0).map(([rate, v]) => ({ rate, amount: v / 100 })),
  };
}

const AMOUNT = /^\d{1,9}(\.\d{1,2})?$/;

/** Checks lines sent from the browser. Returns clean lines or the first problem. */
export function parseLines(json: string): { lines: Line[] } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { error: "The line items couldn't be read. Please try again." };
  }
  if (!Array.isArray(raw) || raw.length === 0) return { error: "Add at least one line item." };
  if (raw.length > 100) return { error: "A document can have at most 100 lines." };
  const lines: Line[] = [];
  for (const [i, r] of raw.entries()) {
    const row = r as Record<string, unknown>;
    const description = String(row.description ?? "").trim();
    const quantity = String(row.quantity ?? "").trim();
    const price = String(row.unit_price ?? "").replace(/[£,\s]/g, "");
    const vat = Number(row.vat_rate);
    const n = i + 1;
    if (!description || description.length > 500) return { error: `Line ${n}: please enter a description (up to 500 characters).` };
    if (!AMOUNT.test(quantity) || Number(quantity) <= 0 || Number(quantity) > 1_000_000) return { error: `Line ${n}: quantity must be a number above 0 (up to 2 decimal places).` };
    if (!AMOUNT.test(price) || Number(price) > 100_000_000) return { error: `Line ${n}: price must be an amount like 120 or 120.50.` };
    if (!(VAT_RATES as readonly number[]).includes(vat)) return { error: `Line ${n}: VAT must be 20%, 5% or 0%.` };
    lines.push({ description, quantity: Number(quantity), unit_price: Number(price), vat_rate: vat });
  }
  return { lines };
}
