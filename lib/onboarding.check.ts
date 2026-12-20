import assert from "node:assert/strict";
import { dueEmails, onboardingEmail, type Firm } from "./onboarding";

const now = new Date("2026-12-20T09:00:00Z");
const firm = (id: string, daysAgo: number, extra: Partial<Firm> = {}): Firm => ({
  id, name: `Firm ${id}`, created_at: new Date(now.getTime() - daysAgo * 86_400_000 - 3600_000).toISOString(),
  trial_ends_at: new Date(now.getTime() + (14 - daysAgo) * 86_400_000).toISOString(), setup_completed_at: null, is_demo: false, status: "active", billing_status: "trialing", ...extra,
});
const due = dueEmails([
  firm("a", 2), firm("b", 1), firm("c", 10), firm("d", 10, { billing_status: "active" }), firm("e", 3, { is_demo: true }),
  firm("f", 2, { status: "pending" }), firm("g", 3), firm("h", 20),
], new Set(["g:day2"]), now).map((d) => `${d.firm.id}:${d.kind}`);
assert.deepEqual(due, ["a:day2", "c:day10"]);

const e = onboardingEmail("day10", firm("c", 10), now);
assert.equal(e.subject, "Your Worksbridge trial ends in 4 days");
assert.ok(e.text.includes("Reply \"stop\""));
assert.ok(onboardingEmail("day2", firm("a", 2), now).text.includes("haven't finished setting up"));
console.log("onboarding ok");
