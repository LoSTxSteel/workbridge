// Self-check for CIS maths. Run with:  npx tsx lib/cis.check.ts
import assert from "node:assert/strict";
import { cisDeduction, cisMonth, cisRate } from "./cis";

assert.deepEqual(cisDeduction(1000, 200, 20), { labour: 800, deduction: 160, payable: 840 });
assert.deepEqual(cisDeduction(1000, 0, 30), { labour: 1000, deduction: 300, payable: 700 });
assert.deepEqual(cisDeduction(1000, 0, 0), { labour: 1000, deduction: 0, payable: 1000 }, "gross status: nothing held back");
assert.deepEqual(cisDeduction(100.05, 0, 20), { labour: 100.05, deduction: 20.01, payable: 80.04 }, "rounded down to the penny");
assert.equal(cisDeduction(500, 900, 20).deduction, 0, "materials can't exceed the invoice");
assert.equal(cisRate("registered"), 20);
assert.equal(cisRate(null), null);

assert.deepEqual(cisMonth("2026-12-12"), { start: "2026-12-06", end: "2027-01-05", returnDue: "2027-01-19", key: "2027-01" });
assert.deepEqual(cisMonth("2026-12-05"), { start: "2026-11-06", end: "2026-12-05", returnDue: "2026-12-19", key: "2026-12" });
assert.equal(cisMonth("2027-01-03").start, "2026-12-06", "early January belongs to the month starting 6 December");
console.log("cis checks passed");
