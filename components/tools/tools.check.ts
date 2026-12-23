import assert from "node:assert/strict";
import { addMonths } from "./RetentionCalculator";

assert.equal(addMonths("2026-01-15", 12), "2027-01-15");
assert.equal(addMonths("2026-01-31", 1), "2026-02-28", "end of a shorter month");
assert.equal(addMonths("2027-08-31", 6), "2028-02-29", "leap year");
console.log("tools checks passed");
