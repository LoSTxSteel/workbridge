// Self-check for form validation. Run with:  npx tsx lib/validate.check.ts
import assert from "node:assert/strict";
import { validate } from "./validate";
import { RESOURCES } from "./resources";

const job = RESOURCES.jobs.fields;
const ok = (values: Record<string, string>) => validate(job, (n) => values[n] ?? null);

const good = ok({ name: "  Drainage ", status: "planned", value: "£12,500.50", start_date: "2026-12-10", customer_id: "" });
assert.ok("row" in good);
if ("row" in good) {
  assert.equal(good.row.name, "Drainage");
  assert.equal(good.row.value, "12500.50");
  assert.equal(good.row.customer_id, null);
  assert.equal(good.row.start_date, "2026-12-10");
}

assert.ok("error" in ok({ status: "planned" }), "name is required");
assert.ok("error" in ok({ name: "x", status: "done" }), "status must be one of the options");
assert.ok("error" in ok({ name: "x", status: "planned", value: "12.345" }), "money has at most 2 decimals");
assert.ok("error" in ok({ name: "x", status: "planned", value: "-5" }), "money can't be negative");
assert.ok("error" in ok({ name: "x", status: "planned", start_date: "2026-02-30" }), "impossible dates are refused");
assert.ok("error" in ok({ name: "x", status: "planned", customer_id: "1 or 1=1" }), "links must be ids");
assert.ok("error" in ok({ name: "x".repeat(201), status: "planned" }), "long text is refused");

const emp = validate(RESOURCES.employees.fields, (n) => ({ full_name: "Sam", employment_status: "employed", pay_type: "hourly", email: "Sam@Example.COM", login_role: "" })[n] ?? null);
assert.ok("row" in emp && emp.row.email === "sam@example.com" && emp.row.login_role === null);
assert.ok("error" in validate(RESOURCES.employees.fields, (n) => ({ full_name: "Sam", employment_status: "employed", pay_type: "hourly", login_role: "owner" })[n] ?? null), "nobody can be made owner from a form");

// Field settings are sent to the browser form, so they must be plain data (no RegExp, functions or classes).
for (const r of Object.values(RESOURCES)) assert.deepEqual(JSON.parse(JSON.stringify(r.fields)), r.fields, `${r.title} fields must be plain data`);
const empFields = RESOURCES.employees.fields;
const sub = { full_name: "Sam", employment_status: "subcontractor", pay_type: "daily" } as Record<string, string>;
assert.ok("row" in validate(empFields, (n) => ({ ...sub, utr: "12345 67890" })[n] ?? null), "UTR with a space is fine");
assert.ok("error" in validate(empFields, (n) => ({ ...sub, utr: "123" })[n] ?? null), "short UTR refused");
console.log("validation checks passed");
