import assert from "node:assert/strict";
import { londonToUtc, riddorDue } from "./safety";

assert.equal(riddorDue("specified", "2027-01-04"), "2027-01-14", "10 days");
assert.equal(riddorDue("over_7_day", "2027-01-04"), "2027-01-19", "15 days");
assert.equal(riddorDue("over_7_day", "2027-03-20"), "2027-04-04", "across the clocks changing");
assert.equal(riddorDue("no", "2027-01-04"), null);
assert.equal(riddorDue("unsure", "2027-01-04"), null);
assert.equal(londonToUtc("2027-01-10", "09:30"), "2027-01-10T09:30:00.000Z", "winter: same as UTC");
assert.equal(londonToUtc("2027-07-10", "09:30"), "2027-07-10T08:30:00.000Z", "summer: an hour behind");
assert.equal(londonToUtc("2027-07-10", "00:30"), "2027-07-09T23:30:00.000Z", "summer just after midnight is the day before in UTC");
assert.equal(londonToUtc("bad", "09:30"), "");
console.log("safety checks passed");
