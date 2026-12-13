import assert from "node:assert/strict";
import { onDay, shift, weekStart } from "./calendar";

assert.equal(weekStart("2026-12-13"), "2026-12-07", "Sunday belongs to the week starting Monday 7th");
assert.equal(weekStart("2026-12-07"), "2026-12-07");
assert.equal(weekStart("2027-01-01"), "2026-12-28", "across the new year");
assert.equal(weekStart("nonsense", new Date(2026, 11, 10)), "2026-12-07");
assert.equal(shift("2026-12-28", 7), "2027-01-04");
assert.equal(shift("2027-03-29", -7), "2027-03-22", "across the clocks changing");
assert.ok(onDay({ start_date: "2026-12-01", due_date: "2026-12-10" }, "2026-12-10"));
assert.ok(!onDay({ start_date: "2026-12-01", due_date: "2026-12-10" }, "2026-12-11"));
assert.ok(onDay({ start_date: "2026-12-01", due_date: null }, "2027-02-01"), "no finish date = ongoing");
assert.ok(!onDay({ start_date: null, due_date: "2026-12-10" }, "2026-12-05"), "no start date = not scheduled");
console.log("calendar checks passed");
