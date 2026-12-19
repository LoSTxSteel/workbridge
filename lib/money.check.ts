// Self-check for quote/invoice totals. Run with:  npx tsx lib/money.check.ts
import assert from "node:assert/strict";
import { parseCisRate, parseLines, totals } from "./money";

// Same example as the database test: must agree to the penny.
const t = totals([
  { description: "Labour", quantity: 3, unit_price: 33.33, vat_rate: 20 },
  { description: "Child seat", quantity: 1, unit_price: 10, vat_rate: 5 },
  { description: "Exempt", quantity: 1, unit_price: 7.5, vat_rate: 0 },
]);
assert.deepEqual([t.net, t.vat, t.total], [117.49, 20.5, 137.99]);
assert.deepEqual(t.vatByRate, [{ rate: 20, amount: 20 }, { rate: 5, amount: 0.5 }]);
const rc = totals([{ description: "Groundworks", quantity: 1, unit_price: 1000, vat_rate: 20 }], true);
assert.deepEqual([rc.net, rc.vat, rc.total], [1000, 200, 1000], "reverse charge: VAT shown but not added");
assert.equal(totals([{ description: "x", quantity: 0.1, unit_price: 0.2, vat_rate: 20 }]).net, 0.02, "no floating-point drift");
assert.equal(totals([{ description: "x", quantity: 1.15, unit_price: 100, vat_rate: 20 }]).total, 138, "1.15 x 100 = 115 + 23 VAT");

assert.ok("lines" in parseLines(JSON.stringify([{ description: "Dig", quantity: "2", unit_price: "£1,250.50", vat_rate: 20 }])));
assert.ok("error" in parseLines("[]"), "needs a line");
assert.ok("error" in parseLines("not json"));
assert.ok("error" in parseLines(JSON.stringify([{ description: "x", quantity: "1", unit_price: "10", vat_rate: 17.5 }])), "only UK VAT rates");
assert.ok("error" in parseLines(JSON.stringify([{ description: "x", quantity: "-1", unit_price: "10", vat_rate: 20 }])), "no negative quantities");
assert.ok("error" in parseLines(JSON.stringify([{ description: "", quantity: "1", unit_price: "10", vat_rate: 20 }])), "needs a description");
assert.ok("error" in parseLines(JSON.stringify(Array(101).fill({ description: "x", quantity: "1", unit_price: "1", vat_rate: 0 }))), "max 100 lines");
// CIS: 20% of labour only. Labour 1000 + materials 500, VAT 20% => total 1800, deduction 200, due 1600.
const cis = totals([
  { description: "Labour", quantity: 1, unit_price: 1000, vat_rate: 20, is_labour: true },
  { description: "Stone", quantity: 1, unit_price: 500, vat_rate: 20 },
], false, 20);
assert.deepEqual([cis.total, cis.labour, cis.cisDeduction, cis.amountDue], [1800, 1000, 200, 1600]);
// Reverse charge + CIS 30%: VAT not in total; deduction on labour only.
const both = totals([{ description: "Labour", quantity: 1, unit_price: 333.33, vat_rate: 20, is_labour: true }], true, 30);
assert.deepEqual([both.total, both.cisDeduction, both.amountDue], [333.33, 99.99, 233.34], "30% of 333.33 = 99.999, rounded down");
assert.equal(totals([{ description: "x", quantity: 1, unit_price: 100, vat_rate: 0, is_labour: true }]).amountDue, 100, "no CIS rate: nothing deducted");
assert.equal(parseCisRate("20"), 20);
assert.equal(parseCisRate("0"), 0);
assert.equal(parseCisRate(""), null);
assert.equal(parseCisRate("15"), null);
const pl = parseLines(JSON.stringify([{ description: "Dig", quantity: "1", unit_price: "10", vat_rate: 20, is_labour: true }]));
assert.ok("lines" in pl && pl.lines[0].is_labour === true);
console.log("money checks passed");
