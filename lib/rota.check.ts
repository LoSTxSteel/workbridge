import assert from "node:assert/strict";
import { parseRotaCell } from "./rota";

const id = "12175df5-1cf6-4e7c-aeba-0a1cf24de7af";
assert.deepEqual(parseRotaCell("clear", "", ""), { clear: true });
assert.deepEqual(parseRotaCell(`job:${id}`, "", " bring the 3t dumper "), { job_id: id, place: null, note: "bring the 3t dumper" });
assert.ok("error" in parseRotaCell("job:not-a-uuid", "", ""));
assert.deepEqual(parseRotaCell("Yard", "", ""), { job_id: null, place: "Yard", note: null });
assert.deepEqual(parseRotaCell("other", " CSCS course ", ""), { job_id: null, place: "CSCS course", note: null });
assert.ok("error" in parseRotaCell("other", "   ", ""));
assert.ok("error" in parseRotaCell("other", "x".repeat(61), ""));
console.log("rota checks passed");
