// Self-check for report figures. Run with:  npx tsx lib/reports.check.ts
import assert from "node:assert/strict";
import { jobProfit, spendByCategory, type Tx } from "./reports";

const today = new Date(2026, 11, 10);
const tx: Tx[] = [
  { date: "2026-12-01", direction: "out", amount: 300, category: "Materials", status: "paid", job_id: "j1" },
  { date: "2026-12-02", direction: "out", amount: 500, category: "Machinery hire", status: "paid", job_id: "j1" }, // not double counted
  { date: "2026-12-03", direction: "in", amount: 2000, category: "Customer payment", status: "paid", job_id: "j1" },
  { date: "2026-12-04", direction: "out", amount: 50, category: "Fuel", status: "paid", job_id: null },
  { date: "2026-12-05", direction: "out", amount: 160, category: "Labour", status: "paid", job_id: "j1" },
];
const [j] = jobProfit(
  [{ id: "j1", name: "Drainage", status: "in_progress", value: 5000, customer: "Harlow" }],
  tx,
  [{ job_id: "j1", start_date: "2026-12-01", actual_return: "2026-12-05", rate: 100, rate_period: "day" }],
  [{ job_id: "j1", total: 3000, status: "sent" }, { job_id: "j1", total: 999, status: "void" }],
  today,
);
assert.equal(j.labour, 160, "labour payments for the job");
assert.equal(j.hire, 500, "5 days x £100 from the hire record");
assert.equal(j.other, 300, "materials only; the 'Machinery hire' payment isn't counted again");
assert.equal(j.costs, 960);
assert.equal(j.profit, 4040);
const [w] = jobProfit([{ id: "j2", name: "W", status: "in_progress", value: 0, customer: null }], [{ date: "2026-12-06", direction: "out", amount: 90, category: "Wages", status: "paid", job_id: "j2" }], [], [], today);
assert.equal(w.labour, 90, "wages count as labour");
assert.equal(j.margin, 81);
assert.equal(j.invoiced, 3000, "void invoices ignored");
assert.equal(j.received, 2000);

assert.deepEqual(spendByCategory(tx).map((r) => r.category), ["Machinery hire", "Materials", "Labour", "Fuel"]);
console.log("report checks passed");
