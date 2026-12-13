import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { buildXlsx } from "./xlsx";

const bytes = buildXlsx([
  { name: "Jobs", title: "Profit by job", subtitle: "Acme Groundworks · 1 Dec 2026 to 31 Dec 2026", totals: true,
    columns: [{ header: "Job" }, { header: "Start", kind: "date" }, { header: "Value", kind: "money" }, { header: "Margin", kind: "percent" }],
    rows: [["Drive <&> \"Co\"", "2026-12-01", 12500, 37.4], ["=HYPERLINK(\"x\")", null, "99.50", null]] },
  { name: "Second/Sheet", title: "Empty", columns: [{ header: "A" }], rows: [] },
]);
assert.equal(bytes[0], 0x50); assert.equal(bytes[1], 0x4b, "zip signature");
writeFileSync(process.argv[2] ?? "/tmp/xlsx-check.xlsx", bytes);
console.log("xlsx checks passed");
