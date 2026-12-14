import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { buildXlsx } from "./xlsx";
import { readXlsx, rowsToTsv } from "./xlsxRead";

const inflate = async (b: Uint8Array) => new Uint8Array(inflateRawSync(b));
(async () => {
  // Our own template (no title: header in row 1) reads back as header + example row.
  const ours = buildXlsx([{ name: "Customers", columns: [{ header: "Company name" }, { header: "Start", kind: "date" }, { header: "Value", kind: "money" }], rows: [["Acme <Ltd>", "2026-01-31", 12500]] }]);
  assert.deepEqual(await readXlsx(ours, inflate), [["Company name", "Start", "Value"], ["Acme <Ltd>", "31/01/2026", "12500"]]);
  // A file Excel-style tools write (shared strings, a real date cell, blank cells).
  let made: Uint8Array | null = null;
  try { made = new Uint8Array(readFileSync("/tmp/in.xlsx")); } catch { /* the sample file is only made locally */ }
  if (made) {
    const rows = await readXlsx(made, inflate);
    assert.deepEqual(rows[1], ["Acme & Sons", "Jo\tSmith", "31/01/2026", "12500"]);
    assert.deepEqual(rows[2], ["", "Only B"]);
    assert.equal(rowsToTsv(rows).split("\n")[1], "Acme & Sons\tJo Smith\t31/01/2026\t12500");
  }
  await assert.rejects(readXlsx(new Uint8Array([1, 2, 3]), inflate));
  console.log("xlsx read checks passed");
})();
