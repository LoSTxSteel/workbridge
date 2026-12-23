import assert from "node:assert/strict";
import { daysOverdue, packSummary } from "./packSummary";

const s = packSummary({
  invoices: [
    { net: 1000, vat: 200, total: 1200, labour: 800, cis_deduction: 160, reverse_charge: false },
    { net: "5000", vat: 0, total: 5000, labour: 3000, cis_deduction: 600, reverse_charge: true },
  ],
  bills: [{ amount: 120, vat: 20 }], expenses: [{ amount: "60", vat: null }],
  pay: [{ gross: 2000, tax: 250, ni: 120, pension: 60, other_deductions: 0, net: 1570 }],
  cis: [{ amount: 1000, materials: 200, deduction: 160 }],
  received: [{ amount: 1200 }], billsPaid: [{ amount: 120, vat: 20 }],
});
assert.deepEqual(s.vat, { box1: 200, box4: 20, box6: 6000, box7: 160 });
assert.equal(s.sales.cisSuffered, 760);
assert.equal(s.cis.deducted, 160);
assert.equal(s.pay.net, 1570);
assert.equal(daysOverdue("2026-12-01", "2026-12-20"), 19);
assert.equal(daysOverdue("2026-12-25", "2026-12-20"), 0);
console.log("packSummary ok");

// A credit note arrives as negative amounts and takes sales, VAT and CIS down.
const withCredit = packSummary({
  invoices: [
    { net: 1000, vat: 200, total: 1200, labour: 800, cis_deduction: 160, reverse_charge: false },
    { net: -250, vat: -50, total: -300, labour: -250, cis_deduction: -50, reverse_charge: false },
  ],
  bills: [], expenses: [], pay: [], cis: [], received: [], billsPaid: [],
});
assert.equal(withCredit.vat.box1, 150);
assert.equal(withCredit.vat.box6, 750);
assert.equal(withCredit.sales.cisSuffered, 110);
console.log("credit note pack ok");
