// Construction Industry Scheme: how much tax to hold back from a subcontractor, and which CIS month a payment falls in.
// The deduction is only on labour (the invoice minus materials, all excluding VAT).

export const CIS_STATUS = [
  { value: "gross", label: "Gross: 0% deducted", rate: 0 },
  { value: "registered", label: "Registered: 20% deducted", rate: 20 },
  { value: "unregistered", label: "Not registered: 30% deducted", rate: 30 },
] as const;
export type CisStatus = (typeof CIS_STATUS)[number]["value"];

export const cisRate = (s: string | null | undefined) => CIS_STATUS.find((c) => c.value === s)?.rate ?? null;

/** All in pounds; worked in pennies. The deduction is rounded down to the penny, so it's never more than the rate. */
export function cisDeduction(gross: number, materials: number, rate: number) {
  const g = Math.round(gross * 100);
  const m = Math.min(Math.round(materials * 100), g);
  const labour = g - m;
  const deduction = Math.floor((labour * rate) / 100);
  return { labour: labour / 100, deduction: deduction / 100, payable: (g - deduction) / 100 };
}

/** CIS months run from the 6th of one month to the 5th of the next. Returns the month's start/end and when the return is due. */
export function cisMonth(isoDate: string) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const start = new Date(Date.UTC(y, m - 1 - (d < 6 ? 1 : 0), 6));
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 5));
  const due = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), 19));
  const iso = (x: Date) => x.toISOString().slice(0, 10);
  return { start: iso(start), end: iso(end), returnDue: iso(due), key: iso(end).slice(0, 7) };
}
