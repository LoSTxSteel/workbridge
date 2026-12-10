// Financial calculations for the dashboard.
// Cash flow (money actually received/paid) and profit (work invoiced minus costs)
// are deliberately kept separate — they are NOT the same thing.
import { addDays } from "./dates";
import type { MoneyRow } from "./dashboard";

export type Transaction = { date: Date; direction: "in" | "out"; amount: number; category?: string };
/** Income that was recorded, whether paid yet or not. */
export type Invoice = { id?: string; customer?: string; issued: Date; due: Date; amount: number; paidOn?: Date };

const local = (v: string) => new Date(`${v.slice(0, 10)}T00:00:00`);

/** Splits recorded transactions into cash actually moved (paid) and income recorded (paid or owed). */
export function fromMoneyRows(rows: MoneyRow[]) {
  const transactions: Transaction[] = rows.filter((r) => r.status === "paid").map((r) => ({ date: local(r.date), direction: r.direction, amount: r.amount }));
  const invoices: Invoice[] = rows
    .filter((r) => r.direction === "in")
    .map((r) => ({ issued: local(r.date), due: local(r.due_date ?? r.date), amount: r.amount, paidOn: r.status === "paid" ? local(r.date) : undefined }));
  return { transactions, invoices };
}

export type Period = "week" | "month" | "quarter" | "year" | "custom";
export type Range = { from: Date; to: Date }; // both inclusive, local midnight

export function periodRange(period: Exclude<Period, "custom">, today: Date): Range {
  const to = addDays(today, 0);
  const y = to.getFullYear();
  const m = to.getMonth();
  if (period === "week") return { from: addDays(to, -((to.getDay() + 6) % 7)), to }; // weeks start Monday
  if (period === "month") return { from: new Date(y, m, 1), to };
  if (period === "quarter") return { from: new Date(y, m - (m % 3), 1), to };
  return { from: new Date(y, 0, 1), to };
}

const inRange = (date: Date, r: Range) => date >= r.from && date <= r.to;

export function summarise(transactions: Transaction[], invoices: Invoice[], r: Range, today: Date) {
  let received = 0;
  let spent = 0;
  for (const t of transactions) {
    if (!inRange(t.date, r)) continue;
    if (t.direction === "in") received += t.amount;
    else spent += t.amount;
  }
  const invoiced = invoices.filter((i) => inRange(i.issued, r)).reduce((s, i) => s + i.amount, 0);
  // Outstanding is a snapshot as of today, not tied to the selected period.
  const unpaid = invoices.filter((i) => !i.paidOn);
  const todayMidnight = addDays(today, 0);
  return {
    received,
    spent,
    netCash: received - spent,
    invoiced,
    // shortcut: treats costs paid in the period as costs incurred; proper accruals come with Phase 5/6.
    estimatedProfit: invoiced - spent,
    outstanding: unpaid.reduce((s, i) => s + i.amount, 0),
    outstandingCount: unpaid.length,
    overdueCount: unpaid.filter((i) => i.due < todayMidnight).length,
  };
}

export type Bucket = { label: string; income: number; spending: number };

/** Groups cash in/out by day (≤31 days), week (≤120 days) or month. */
export function buckets(transactions: Transaction[], r: Range): Bucket[] {
  const days = Math.round((r.to.getTime() - r.from.getTime()) / 86_400_000) + 1;
  const unit = days <= 31 ? "day" : days <= 120 ? "week" : "month";

  const keyOf = (date: Date): Date => {
    if (unit === "day") return addDays(date, 0);
    if (unit === "month") return new Date(date.getFullYear(), date.getMonth(), 1);
    const weeksIn = Math.floor((addDays(date, 0).getTime() - r.from.getTime()) / (7 * 86_400_000));
    return addDays(r.from, weeksIn * 7);
  };
  const label = (date: Date) =>
    unit === "month"
      ? date.toLocaleDateString("en-GB", { month: "short", year: "2-digit" })
      : date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });

  // Pre-fill every bucket so empty days/weeks still show on the chart.
  const map = new Map<number, Bucket>();
  for (let cur = keyOf(r.from); cur <= r.to; ) {
    map.set(cur.getTime(), { label: label(cur), income: 0, spending: 0 });
    cur = unit === "day" ? addDays(cur, 1) : unit === "week" ? addDays(cur, 7) : new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
  }
  for (const t of transactions) {
    if (!inRange(t.date, r)) continue;
    const b = map.get(keyOf(t.date).getTime());
    if (!b) continue;
    if (t.direction === "in") b.income += t.amount;
    else b.spending += t.amount;
  }
  return [...map.values()];
}
