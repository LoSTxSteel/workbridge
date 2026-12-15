// UK tax years run 6 April to 5 April. A tax year is named by the year it starts: 2026 = 6 Apr 2026 to 5 Apr 2027.

export type PayRow = { paid_on: string; gross: number; tax: number; ni: number; pension: number; other_deductions: number; net: number };

export function taxYearOf(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return m > 4 || (m === 4 && d >= 6) ? y : y - 1;
}

export const taxYearRange = (y: number) => ({ start: `${y}-04-06`, end: `${y + 1}-04-05`, label: `${y}/${String((y + 1) % 100).padStart(2, "0")}` });

const r2 = (n: number) => Math.round(n * 100) / 100;

export function payTotals(rows: PayRow[]) {
  const t = { gross: 0, tax: 0, ni: 0, pension: 0, other: 0, net: 0, count: rows.length };
  for (const r of rows) {
    t.gross += Number(r.gross); t.tax += Number(r.tax); t.ni += Number(r.ni);
    t.pension += Number(r.pension); t.other += Number(r.other_deductions); t.net += Number(r.net);
  }
  return { gross: r2(t.gross), tax: r2(t.tax), ni: r2(t.ni), pension: r2(t.pension), other: r2(t.other), net: r2(t.net), count: t.count };
}

/** Gross and net per calendar month, in tax-year order: April to March, plus 1-5 April of the next year if anything was paid then. */
export function payByMonth(rows: PayRow[], year: number) {
  const months = Array.from({ length: 13 }, (_, i) => {
    const m = ((3 + i) % 12) + 1;
    const y = i < 9 ? year : year + 1;
    return { key: `${y}-${String(m).padStart(2, "0")}`, gross: 0, net: 0 };
  });
  for (const r of rows) {
    const slot = months.find((m) => r.paid_on.startsWith(m.key));
    if (slot) { slot.gross = r2(slot.gross + Number(r.gross)); slot.net = r2(slot.net + Number(r.net)); }
  }
  return months[12].gross ? months : months.slice(0, 12);
}

/** UK sort code and account number: digits only, 6 and 8 long. Returns cleaned values or an error. */
export function cleanBank(sort: string, number: string): { sort: string; number: string } | { error: string } {
  const s = sort.replace(/[\s-]/g, "");
  const n = number.replace(/\s/g, "");
  if (!/^\d{6}$/.test(s)) return { error: "A sort code is 6 digits, like 12-34-56." };
  if (!/^\d{8}$/.test(n)) return { error: "An account number is 8 digits." };
  return { sort: s, number: n };
}
