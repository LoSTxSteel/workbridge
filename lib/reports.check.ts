// Self-check for report figures. Run with:  npx tsx lib/reports.check.ts
import assert from "node:assert/strict";
import { jobProfit, labourByEmployee, spendByCategory, type TimeRow, type Tx } from "./reports";

const today = new Date(2026, 11, 10);
const tx: Tx[] = [
  { date: "2026-12-01", direction: "out", amount: 300, category: "Materials", status: "paid", job_id: "j1" },
  { date: "2026-12-02", direction: "out", amount: 500, category: "Machinery hire", status: "paid", job_id: "j1" }, // not double counted
  { date: "2026-12-03", direction: "in", amount: 2000, category: "Customer payment", status: "paid", job_id: "j1" },
  { date: "2026-12-04", direction: "out", amount: 50, category: "Fuel", status: "paid", job_id: null },
];
const time: TimeRow[] = [
  { job_id: "j1", status: "approved", employee_id: "e1", clock_in: "2026-12-01T08:00:00Z", clock_out: "2026-12-01T16:30:00Z", break_minutes: 30, employee: { full_name: "Sam", pay_type: "hourly", pay_rate: 20 } },
  { job_id: "j1", status: "rejected", employee_id: "e1", clock_in: "2026-12-02T08:00:00Z", clock_out: "2026-12-02T16:00:00Z", break_minutes: 0, employee: { full_name: "Sam", pay_type: "hourly", pay_rate: 20 } },
];
const [j] = jobProfit(
  [{ id: "j1", name: "Drainage", status: "in_progress", value: 5000, customer: "Harlow" }],
  tx,
  [{ job_id: "j1", start_date: "2026-12-01", actual_return: "2026-12-05", rate: 100, rate_period: "day" }],
  time,
  [{ job_id: "j1", total: 3000, status: "sent" }, { job_id: "j1", total: 999, status: "void" }],
  today,
);
assert.equal(j.labour, 160, "8h x £20, rejected timesheet ignored");
assert.equal(j.hire, 500, "5 days x £100 from the hire record");
assert.equal(j.other, 300, "materials only; the 'Machinery hire' payment isn't counted again");
assert.equal(j.costs, 960);
assert.equal(j.profit, 4040);
assert.equal(j.margin, 81);
assert.equal(j.invoiced, 3000, "void invoices ignored");
assert.equal(j.received, 2000);

assert.deepEqual(spendByCategory(tx).map((r) => r.category), ["Machinery hire", "Materials", "Fuel"]);
const lab = labourByEmployee(time);
assert.equal(lab[0].hours, 16, "8h + 8h (both finished entries count as hours worked)");
assert.equal(lab[0].entries, 2);
console.log("report checks passed");
