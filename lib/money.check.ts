// Self-check for quote/invoice totals. Run with:  npx tsx lib/money.check.ts
import assert from "node:assert/strict";
import { parseLines, totals } from "./money";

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
console.log("money checks passed");
