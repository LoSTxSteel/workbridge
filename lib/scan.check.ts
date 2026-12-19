import assert from "node:assert/strict";
import { datesIn, readHire, readKit } from "./scan";

assert.deepEqual(datesIn("From 14/12/2026 to 21 Dec 2026"), ["2026-12-14", "2026-12-21"]);
assert.deepEqual(datesIn("no dates here 12.5"), []);

const speedy = `SPEEDY HIRE PLC
Hire Contract No: SH-448821
Description: 3T Mini Excavator
On Hire Date: 14/12/2026
Off Hire Date
04/01/2027
Rate £320.00 per week + VAT
Terms and conditions apply`;
assert.deepEqual(readHire(speedy), { supplier: "Speedy Hire", reference: "SH-448821", machine: "3T Mini Excavator", start_date: "2026-12-14", expected_return: "2027-01-04", rate: "320.00", rate_period: "week" });

const local = `Teesside Plant Hire Ltd
Docket 55120
1 x Thwaites 3 tonne dumper
Delivered 02/12/26
Daily rate: £45`;
const l = readHire(local);
assert.equal(l.supplier, "Teesside Plant Hire Ltd");
assert.equal(l.machine, "1 x Thwaites 3 tonne dumper");
assert.equal(l.start_date, "2026-12-02");
assert.equal(l.rate, "45.00");
assert.equal(l.rate_period, "day");

const harness = `LOLER Thorough Examination Report
Equipment: Petzl Newton full body harness
Serial No: 21A0457
Date of examination: 03/12/2026
Next examination due: 03/06/2027
Result: PASS - safe to use
Examined by: J Smith, North East Safety Ltd`;
assert.deepEqual(readKit(harness), { kind: "Harness", name: "Petzl Newton full body harness", serial_number: "21A0457", inspected_on: "2026-12-03", next_inspection: "2027-06-03", status: "in_use", inspected_by: "J Smith, North East Safety Ltd" });

const sling = `Inspection certificate
2 leg chain sling 7mm
ID: CS-0091
Inspection date 1 Nov 2026
Result: FAILED - link worn. Withdraw from use.`;
const s = readKit(sling);
assert.equal(s.kind, "Lifting chains or slings");
assert.equal(s.name, "2 leg chain sling 7mm");
assert.equal(s.serial_number, "CS-0091");
assert.equal(s.status, "quarantined");
assert.equal(s.inspected_on, "2026-11-01");
console.log("scan checks passed");
