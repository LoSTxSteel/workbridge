// Self-check for cost calculations. Run with:  npx tsx lib/costs.check.ts
import assert from "node:assert/strict";
import { hireCost, hireDays, hireOnJob, round2 } from "./costs";

const today = new Date(2026, 11, 10);
assert.equal(hireDays({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 10);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 1000);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-07", rate: 300, rate_period: "week" }, today), 300, "7 days = 1 week");
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-08", rate: 300, rate_period: "week" }, today), 600, "8 days = 2 started weeks");
assert.equal(hireCost({ start_date: "2026-12-20", actual_return: null, rate: 100, rate_period: "day" }, today), 0, "future hires cost nothing yet");

assert.equal(round2(0.1 + 0.2), 0.3);
console.log("cost checks passed");

// Hire share on a job (today = 2026-12-10 above)
const h8 = { start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" };
assert.deepEqual(hireOnJob(h8, "2026-12-05", "2026-12-07", today), { days: 3, perDay: 100, cost: 300 });
assert.deepEqual(hireOnJob(h8, "2026-12-08", null, today), { days: 3, perDay: 100, cost: 300 }, "still on the job: up to today");
assert.equal(hireOnJob({ ...h8, actual_return: "2026-12-06" }, "2026-12-05", null, today).days, 2, "stops when the hire ends");
assert.equal(hireOnJob({ ...h8, actual_return: "2026-12-03" }, "2026-12-05", null, today).days, 0, "returned before it reached the job");
assert.equal(hireOnJob({ ...h8, start_date: "2026-12-06" }, "2026-12-01", "2026-12-07", today).days, 2, "starts when the hire starts");
assert.deepEqual(hireOnJob({ ...h8, rate: 350, rate_period: "week" }, "2026-12-01", "2026-12-02", today), { days: 2, perDay: 50, cost: 100 }, "weekly rate split per day");
console.log("hire-on-job checks passed");
