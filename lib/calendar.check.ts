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

import { monthWeeks, weekBars } from "./calendar";
assert.deepEqual(monthWeeks("2026-12-13"), ["2026-11-30", "2026-12-07", "2026-12-14", "2026-12-21", "2026-12-28"]);
assert.equal(monthWeeks("2027-02-10").length, 4, "Feb 2027 starts on a Monday: exactly 4 rows");
const bars = weekBars([
  { id: "a", start_date: "2026-12-01", due_date: "2026-12-09" }, // from last week, ends Wed
  { id: "b", start_date: "2026-12-10", due_date: "2026-12-12" }, // Thu-Sat: fits in a's lane
  { id: "c", start_date: "2026-12-08", due_date: null },          // Tue onwards, ongoing
  { id: "d", start_date: "2026-12-20", due_date: null },          // next week: not shown
], "2026-12-07");
const by = Object.fromEntries(bars.map((b) => [(b.item as { id: string }).id, b]));
assert.equal(bars.length, 3);
assert.deepEqual([by.a.from, by.a.to, by.a.continued, by.a.continues], [0, 2, true, false]);
assert.deepEqual([by.c.from, by.c.to, by.c.continues], [1, 6, true]);
assert.equal(by.b.lane, by.a.lane, "b reuses a's row after a ends");
assert.notEqual(by.c.lane, by.a.lane, "overlapping bars get different rows");
console.log("calendar bar checks passed");
