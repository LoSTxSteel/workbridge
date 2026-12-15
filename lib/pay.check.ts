import assert from "node:assert/strict";
import { cleanBank, payByMonth, payTotals, taxYearOf, taxYearRange } from "./pay";

assert.equal(taxYearOf("2026-04-05"), 2025, "5 April is the last day of the old tax year");
assert.equal(taxYearOf("2026-04-06"), 2026);
assert.equal(taxYearOf("2027-01-15"), 2026);
assert.deepEqual(taxYearRange(2026), { start: "2026-04-06", end: "2027-04-05", label: "2026/27" });

const rows = [
  { paid_on: "2026-04-10", gross: 1000, tax: 100, ni: 50, pension: 30, other_deductions: 0, net: 820 },
  { paid_on: "2026-04-24", gross: 1000, tax: 100, ni: 50, pension: 30, other_deductions: 20, net: 800 },
  { paid_on: "2027-01-08", gross: 500.5, tax: 0, ni: 0, pension: 0, other_deductions: 0, net: 500.5 },
];
assert.deepEqual(payTotals(rows), { gross: 2500.5, tax: 200, ni: 100, pension: 60, other: 20, net: 2120.5, count: 3 });
const months = payByMonth(rows, 2026);
assert.equal(months.length, 12, "every month of the tax year, April once");
assert.equal(months[0].key, "2026-04");
assert.equal(months[0].gross, 2000);
assert.equal(months.find((m) => m.key === "2027-01")?.net, 500.5);

assert.deepEqual(cleanBank("12-34-56", "1234 5678"), { sort: "123456", number: "12345678" });
assert.ok("error" in cleanBank("12345", "12345678"));
assert.ok("error" in cleanBank("123456", "1234567"));
console.log("pay checks passed");
