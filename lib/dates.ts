const DAY = 86_400_000;

/** Midnight (local time) `n` days from `today`. */
export function addDays(today: Date, n: number): Date {
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() + n);
  return d;
}

/** Whole days from `today` until `date` (negative = in the past). */
export function daysUntil(date: Date, today: Date): number {
  return Math.round((addDays(date, 0).getTime() - addDays(today, 0).getTime()) / DAY);
}

export function formatDate(d: Date): string {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export function formatMoney(n: number): string {
  return n.toLocaleString("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
}

/** "Overdue by 3 days", "Due today", "Due in 5 days" */
export function dueLabel(date: Date, today: Date): string {
  const d = daysUntil(date, today);
  if (d < 0) return `Overdue by ${-d} day${d === -1 ? "" : "s"}`;
  if (d === 0) return "Due today";
  return `Due in ${d} day${d === 1 ? "" : "s"}`;
}

export type Urgency = "overdue" | "soon" | "upcoming";

/** Red when overdue, amber within 7 days, otherwise neutral. */
export function urgency(date: Date, today: Date): Urgency {
  const d = daysUntil(date, today);
  return d < 0 ? "overdue" : d <= 7 ? "soon" : "upcoming";
}

/** Money to the penny, for quotes and invoices: "£1,250.50" */
export function formatPence(n: number): string {
  return n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
}
