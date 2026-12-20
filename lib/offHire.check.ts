import assert from "node:assert/strict";
import { offHireScore } from "./offHire";

const s = offHireScore([
  { start_date: "2026-01-01", expected_return: "2026-02-10", actual_return: "2026-02-10", rate: 100, rate_period: "day" }, // on time
  { start_date: "2026-01-01", expected_return: "2026-03-01", actual_return: "2026-03-04", rate: 70, rate_period: "week" }, // 3 days late at £10/day
  { start_date: "2025-11-01", expected_return: "2025-12-01", actual_return: "2025-12-20", rate: 100, rate_period: "day" }, // before the period
  { start_date: "2026-01-01", expected_return: null, actual_return: "2026-02-01", rate: 100, rate_period: "day" }, // no return date: not scored
  { start_date: "2026-04-01", expected_return: "2026-04-08", actual_return: null, rate: 150, rate_period: "day" }, // 2 days overdue
  { start_date: "2026-04-01", expected_return: "2026-04-20", actual_return: null, rate: 150, rate_period: "day" }, // not due yet
], "2026-01-01", "2026-04-10");
assert.deepEqual(s, { returned: 2, onTime: 1, late: 1, lateCost: 30, overdue: 1, overduePerDay: 150, overdueCost: 300 });
console.log("offHire ok");
