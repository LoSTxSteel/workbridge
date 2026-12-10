// Self-check for cost calculations. Run with:  npx tsx lib/costs.check.ts
import assert from "node:assert/strict";
import { hireCost, hireDays, hoursWorked, labourCost, round2 } from "./costs";

const today = new Date(2026, 11, 10);
assert.equal(hireDays({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 10);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 1000);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-07", rate: 300, rate_period: "week" }, today), 300, "7 days = 1 week");
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-08", rate: 300, rate_period: "week" }, today), 600, "8 days = 2 started weeks");
assert.equal(hireCost({ start_date: "2026-12-20", actual_return: null, rate: 100, rate_period: "day" }, today), 0, "future hires cost nothing yet");

const shift = { clock_in: "2026-12-10T07:30:00Z", clock_out: "2026-12-10T16:00:00Z", break_minutes: 30 };
assert.equal(hoursWorked(shift), 8);
assert.equal(labourCost(shift, { pay_type: "hourly", pay_rate: "15.50" }), 124);
assert.equal(labourCost(shift, { pay_type: "daily", pay_rate: 180 }), 180);
assert.equal(labourCost({ ...shift, clock_out: null }, { pay_type: "hourly", pay_rate: 15 }), 0, "open shifts aren't costed");
assert.equal(hoursWorked({ ...shift, break_minutes: 600 }), 0, "never negative");
assert.equal(round2(0.1 + 0.2), 0.3);
console.log("cost checks passed");
