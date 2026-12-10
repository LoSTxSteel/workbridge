// Calculations behind the Reports page and CSV exports. Pure functions: data in, figures out.
import { hireCost, hoursWorked, labourCost, round2, type HireLike, type TimeLike } from "./costs";

// Hire and labour costs come from hire records and timesheets, so payments in these categories aren't counted twice.
export const CALCULATED = ["Machinery hire", "Labour"];

export type Tx = { date: string; direction: "in" | "out"; amount: number; category: string; status: string; job_id: string | null };
export type JobRow = { id: string; name: string; status: string; value: number | null; customer: string | null };
export type HireRow = HireLike & { job_id: string | null };
export type TimeRow = TimeLike & { job_id: string | null; status: string; employee_id: string; employee: { full_name: string; pay_type: string; pay_rate: string | number | null } | null };
export type InvoiceRow = { job_id: string | null; total: number; status: string };

export function spendByCategory(tx: Tx[]) {
  const map = new Map<string, number>();
  for (const t of tx) if (t.direction === "out") map.set(t.category, (map.get(t.category) ?? 0) + t.amount);
  return [...map.entries()].map(([category, amount]) => ({ category, amount: round2(amount) })).sort((a, b) => b.amount - a.amount);
}

/** Lifetime figures per job: what it's worth, what's been invoiced and received, and what it has cost. */
export function jobProfit(jobs: JobRow[], tx: Tx[], hires: HireRow[], time: TimeRow[], invoices: InvoiceRow[], today: Date) {
  return jobs
    .map((j) => {
      const mine = <T extends { job_id: string | null }>(rows: T[]) => rows.filter((r) => r.job_id === j.id);
      const labour = mine(time).filter((t) => t.status === "submitted" || t.status === "approved").reduce((s, t) => s + (t.employee ? labourCost(t, t.employee) : 0), 0);
      const hire = mine(hires).reduce((s, h) => s + hireCost(h, today), 0);
      const other = mine(tx).filter((t) => t.direction === "out" && !CALCULATED.includes(t.category)).reduce((s, t) => s + t.amount, 0);
      const received = mine(tx).filter((t) => t.direction === "in" && t.status === "paid").reduce((s, t) => s + t.amount, 0);
      const invoiced = mine(invoices).filter((d) => d.status === "sent" || d.status === "paid").reduce((s, d) => s + d.total, 0);
      const costs = round2(labour + hire + other);
      const value = Number(j.value ?? 0);
      return {
        ...j,
        value,
        labour: round2(labour),
        hire: round2(hire),
        other: round2(other),
        costs,
        invoiced: round2(invoiced),
        received: round2(received),
        profit: round2(value - costs),
        margin: value > 0 ? Math.round(((value - costs) / value) * 100) : null,
      };
    })
    .sort((a, b) => b.value - a.value);
}

export function labourByEmployee(time: TimeRow[]) {
  const map = new Map<string, { name: string; hours: number; cost: number; entries: number }>();
  for (const t of time) {
    if (!t.employee || !t.clock_out) continue;
    const row = map.get(t.employee_id) ?? { name: t.employee.full_name, hours: 0, cost: 0, entries: 0 };
    row.hours += hoursWorked(t);
    row.cost += labourCost(t, t.employee);
    row.entries += 1;
    map.set(t.employee_id, row);
  }
  return [...map.values()].map((r) => ({ ...r, hours: round2(r.hours), cost: round2(r.cost) })).sort((a, b) => b.hours - a.hours);
}
