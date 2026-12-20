import assert from "node:assert/strict";
import { preparePayImport } from "./payImport";

const people = new Map([["dan hughes", "e1"], ["mark robson", "e2"]]);
const ok = preparePayImport("Employee,Pay Date,Gross Pay,PAYE,Employee NI,Pension\nDan Hughes,28/11/2026,\"£2,000.00\",-250.00,(120),60\nMark Robson,2026-11-28,1500,100,80,0\nTotal,,3500,350,200,60", people);
assert.ok("rows" in ok);
assert.equal(ok.rows.length, 2);
assert.deepEqual(ok.rows[0], { employee_id: "e1", paid_on: "2026-11-28", gross: 2000, tax: 250, ni: 120, pension: 60, other_deductions: 0, period: null });

const bad = preparePayImport("Name,Date,Gross\nJoe Bloggs,28/11/2026,100\nDan Hughes,31/02/2026,100", people);
assert.ok("errors" in bad && bad.errors.length === 2 && bad.errors[0].includes("Joe Bloggs"));

const split = preparePayImport("Forename,Surname,Payment date,Total gross,Tax\nMark,Robson,1 Dec 2026,900,1000", people);
assert.ok("errors" in split && split.errors[0].includes("more than the gross"));

assert.ok("errors" in preparePayImport("Name,Amount\nDan,1", people));
console.log("payImport ok");
