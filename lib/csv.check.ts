// Self-check for CSV output. Run with:  npx tsx lib/csv.check.ts
import assert from "node:assert/strict";
import { toCsv } from "./csv";

const out = toCsv(["Name", "Amount", "Note"], [
  ["Smith, J", 12.5, 'He said "hi"'],
  ["=HYPERLINK(\"http://evil\")", -40, "+cmd"],
  ["Line\nbreak", null, "@SUM(A1)"],
]);
const lines = out.replace("﻿", "").split("\r\n");
assert.equal(lines[0], "Name,Amount,Note");
assert.equal(lines[1], '"Smith, J",12.5,"He said ""hi"""');
assert.equal(lines[2], `"'=HYPERLINK(""http://evil"")",-40,'+cmd`, "formulas are neutralised, negative numbers kept");
assert.ok(out.includes(`"Line\nbreak",,'@SUM(A1)`), "newlines quoted, empty cells blank");
assert.ok(out.startsWith("﻿"), "Excel byte-order mark");
console.log("csv checks passed");
