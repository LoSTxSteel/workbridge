// Self-check for cost calculations. Run with:  npx tsx lib/costs.check.ts
import assert from "node:assert/strict";
import { hireCost, hireDays, round2 } from "./costs";

const today = new Date(2026, 11, 10);
assert.equal(hireDays({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 10);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: null, rate: 100, rate_period: "day" }, today), 1000);
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-07", rate: 300, rate_period: "week" }, today), 300, "7 days = 1 week");
assert.equal(hireCost({ start_date: "2026-12-01", actual_return: "2026-12-08", rate: 300, rate_period: "week" }, today), 600, "8 days = 2 started weeks");
assert.equal(hireCost({ start_date: "2026-12-20", actual_return: null, rate: 100, rate_period: "day" }, today), 0, "future hires cost nothing yet");

assert.equal(round2(0.1 + 0.2), 0.3);
console.log("cost checks passed");
