// Quick self-check for the finance maths. Run with:  npx tsx lib/finance.check.ts
import assert from "node:assert/strict";
import { buckets, fromMoneyRows, periodRange, summarise, type Invoice, type Transaction } from "./finance";

const today = new Date(2026, 11, 10); // Thu 10 Dec 2026
const tx: Transaction[] = [
  { date: new Date(2026, 11, 8), direction: "in", amount: 1000, category: "x" },
  { date: new Date(2026, 11, 9), direction: "out", amount: 300, category: "x" },
  { date: new Date(2026, 11, 1), direction: "out", amount: 200, category: "x" }, // this month, not this week
  { date: new Date(2026, 10, 30), direction: "in", amount: 5000, category: "x" }, // last month
];
const inv: Invoice[] = [
  { id: "a", customer: "c", issued: new Date(2026, 11, 2), due: new Date(2027, 0, 1), amount: 800 },
  { id: "b", customer: "c", issued: new Date(2026, 9, 1), due: new Date(2026, 9, 31), amount: 400 }, // overdue
  { id: "c", customer: "c", issued: new Date(2026, 10, 1), due: new Date(2026, 11, 1), amount: 999, paidOn: new Date(2026, 10, 30) },
];

assert.equal(periodRange("week", today).from.getDate(), 7); // Monday 7 Dec
assert.equal(periodRange("quarter", today).from.getMonth(), 9); // 1 Oct

const week = summarise(tx, inv, periodRange("week", today), today);
assert.equal(week.received, 1000);
assert.equal(week.spent, 300);
assert.equal(week.netCash, 700);

const month = summarise(tx, inv, periodRange("month", today), today);
assert.equal(month.spent, 500);
assert.equal(month.invoiced, 800);
assert.equal(month.estimatedProfit, 300);
assert.equal(month.outstanding, 1200);
assert.equal(month.outstandingCount, 2);
assert.equal(month.overdueCount, 1);

const daily = buckets(tx, periodRange("month", today));
assert.equal(daily.length, 10);
assert.equal(daily.reduce((s, b) => s + b.income, 0), 1000);

const monthly = buckets(tx, periodRange("year", today));
assert.equal(monthly.length, 12);
assert.equal(monthly[10].income, 5000);

const split = fromMoneyRows([
  { date: "2026-12-01", direction: "in", amount: 500, status: "paid", due_date: null },
  { date: "2026-12-02", direction: "in", amount: 700, status: "unpaid", due_date: "2026-12-05" },
  { date: "2026-12-03", direction: "out", amount: 200, status: "unpaid", due_date: null },
]);
assert.equal(split.transactions.length, 1, "only paid rows are cash");
assert.equal(split.invoices.length, 2, "all income counts as recorded income");
const s2 = summarise(split.transactions, split.invoices, periodRange("month", today), today);
assert.equal(s2.received, 500);
assert.equal(s2.outstanding, 700);
assert.equal(s2.overdueCount, 1);
assert.equal(s2.invoiced, 1200);

console.log("finance checks passed");
