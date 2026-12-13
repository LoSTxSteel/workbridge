import assert from "node:assert/strict";
import { workingDays } from "./leave";

assert.equal(workingDays("2027-01-04", "2027-01-08"), 5, "Mon-Fri");
assert.equal(workingDays("2027-01-04", "2027-01-11"), 6, "weekend not counted");
assert.equal(workingDays("2027-01-09", "2027-01-10"), 0, "just a weekend");
assert.equal(workingDays("2027-03-26", "2027-03-29"), 2, "across the clocks changing");
console.log("leave checks passed");
