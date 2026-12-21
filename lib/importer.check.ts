// Self-check for spreadsheet import. Run with:  npx tsx lib/importer.check.ts
import assert from "node:assert/strict";
import { parseTable, prepareImport, toIsoDate } from "./importer";

// Reading files
assert.deepEqual(parseTable('﻿Name,Note\r\n"Smith, J","said ""hi"""\r\n\r\n'), [["Name", "Note"], ["Smith, J", 'said "hi"']]);
assert.deepEqual(parseTable("A\tB\nx, y\tz"), [["A", "B"], ["x, y", "z"]], "tab-separated (pasted from Excel)");
assert.deepEqual(parseTable('A;B\n"line\nbreak";2'), [["A", "B"], ["line\nbreak", "2"]], "semicolons and line breaks in cells");

// UK dates
assert.equal(toIsoDate("31/01/2026"), "2026-01-31");
assert.equal(toIsoDate("1-2-26"), "2026-02-01", "day first");
assert.equal(toIsoDate("2026-03-05"), "2026-03-05");
assert.equal(toIsoDate("5th March 2026"), "2026-03-05");
assert.equal(toIsoDate("31/02/2026"), null, "no 31st February");
assert.equal(toIsoDate("46023"), "2026-01-01", "Excel day number");

// Customers from a typical accounts export: other column names, extra columns, a duplicate, a bad row
const customers = prepareImport(
  "customers",
  "Customer Name,Contact,Mobile,Email Address,Balance\nAcme Ltd,Jo,07700 900123,JO@ACME.CO.UK,£120\nBuild Co,,,not-an-email,0\nacme ltd,,,,\nOld Customer,,,,",
  {},
  new Set(["old customer"]),
);
assert.ok(!("error" in customers));
if (!("error" in customers)) {
  assert.deepEqual(customers.ignored, ["Balance"]);
  assert.equal(customers.good.length, 1);
  assert.equal(customers.good[0].row.company_name, "Acme Ltd");
  assert.equal(customers.good[0].row.email, "jo@acme.co.uk");
  assert.equal(customers.good[0].row.phone, "07700 900123");
  assert.deepEqual(customers.bad.map((b) => b.line), [3], "bad email reported with its spreadsheet row");
  assert.deepEqual(customers.duplicates.map((d) => d.line), [4, 5], "same name twice in the file, and one already saved");
}

// Jobs link to customers by name; unknown customers are explained, statuses use everyday words
const jobs = prepareImport("jobs", "Job,Client,Status,Start,Price\nDrive,Acme Ltd,ongoing,01/03/2026,\"£12,500.00\"\nPatio,Nobody,,,", { customers: new Map([["acme ltd", "11111111-1111-1111-1111-111111111111"]]) }, new Set());
if (!("error" in jobs)) {
  assert.equal(jobs.good.length, 1);
  assert.deepEqual(jobs.good[0].row, { name: "Drive", customer_id: "11111111-1111-1111-1111-111111111111", site_address: null, status: "in_progress", start_date: "2026-03-01", due_date: null, completed_date: null, customer_paid_on: null, value: "12500.00", retention_first_due: null, retention_final_due: null, retention_received: null, description: null, notes: null });
  assert.match(jobs.bad[0].error, /isn't in your customers yet/);
} else assert.fail(jobs.error);

// Employees: logins are never imported; required columns missing are reported before anything else
const emp = prepareImport("employees", "Name,Login,Status\nSam,admin,self employed", {}, new Set());
if (!("error" in emp)) {
  assert.equal(emp.good[0].row.employment_status, "subcontractor");
  assert.equal("login_role" in emp.good[0].row, false, "no logins from spreadsheets");
  assert.deepEqual(emp.ignored, ["Login"]);
}
const noName = prepareImport("vehicles", "Make,MOT\nFord,01/01/2027", {}, new Set());
assert.ok(!("error" in noName) && noName.missingRequired.includes("Registration"));

// Bank-style money: minus or brackets mean money out
const money = prepareImport("finances", "Date,Description,Amount\n01/04/2026,Fuel,-45.20\n02/04/2026,Payment,(10.00)\n03/04/2026,Acme paid,1000", {}, new Set());
if (!("error" in money)) {
  assert.deepEqual(money.good.map((g) => [g.row.direction, g.row.amount, g.row.category]), [["out", "45.20", "Other costs"], ["out", "10.00", "Other costs"], ["in", "1000", "Other income"]]);
} else assert.fail(money.error);

assert.ok("error" in prepareImport("customers", "Only a header", {}, new Set()));
console.log("importer checks passed");
