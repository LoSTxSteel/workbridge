import assert from "node:assert/strict";
import { nextValuation, valuationSummary } from "./valuations";

const vars = [{ amount: 5000, status: "approved" }, { amount: -1000, status: "approved" }, { amount: 2500, status: "pending" }, { amount: 900, status: "rejected" }];
const vals = [{ number: 1, contract_done: 20000, variations_done: 0, previous: 0 }, { number: 2, contract_done: 45000, variations_done: 2000, previous: 20000 }];
const s = valuationSummary(100000, vars, vals);
assert.deepEqual(s, { contractSum: 100000, approved: 4000, pending: 2500, revised: 104000, toDate: 47000, remaining: 57000, nextNumber: 3, previous: 47000 });

assert.deepEqual(nextValuation(s, 70000, 4000), { gross: 74000, thisValuation: 27000 }, "invoices the increase only");
assert.ok("error" in nextValuation(s, 40000, 2000), "can't go below the last valuation");
assert.ok("error" in nextValuation(s, 45000, 2000), "nothing new");
assert.ok("error" in nextValuation(s, 100001, 0), "not more than the contract sum");
assert.ok("error" in nextValuation(s, 50000, 4500), "not more than approved variations");

const first = valuationSummary(0, [], []);
assert.equal(first.nextNumber, 1);
assert.deepEqual(nextValuation(first, 12000, 0), { gross: 12000, thisValuation: 12000 }, "a job with no contract sum set still works");
console.log("valuation checks passed");
