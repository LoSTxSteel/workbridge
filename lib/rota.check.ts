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
import { JOB_TONES, jobTone } from "./rota";
assert.equal(jobTone(id), jobTone(id));
assert.ok(JOB_TONES.includes(jobTone("anything")));
console.log("job colours ok");
import { groupByJob, notPlaced, type RotaEntry } from "./rota";
{
  const days = ["2026-12-14", "2026-12-15", "2026-12-19"]; // Mon, Tue, Sat
  const e = (employee_id: string, day: string, kind: RotaEntry["kind"], job_id: string | null = null, label: string | null = null): RotaEntry => ({ employee_id, full_name: employee_id, day, kind, job_id, label, note: null });
  const rows = [
    e("ann", days[0], "job", "j1", "Driveway"), e("bob", days[0], "auto", "j1", "Driveway"),
    e("ann", days[1], "place", null, "Yard"), e("bob", days[1], "leave", null, "Holiday"),
    e("cat", days[0], "none"), e("cat", days[1], "none"), e("cat", days[2], "none"),
  ];
  const g = groupByJob(rows, [{ id: "j1", name: "Driveway" }, { id: "j2", name: "Car park" }], days);
  assert.deepEqual(g.map((x) => x.key), ["job:j1", "job:j2", "place", "leave", "none"]);
  assert.equal(g[0].cells[days[0]].length, 2); // set and auto-filled both count as on the job
  assert.equal(g[1].cells[days[0]].length, 0); // empty job still listed so people can be dropped on it
  assert.equal(g.find((x) => x.key === "none")!.cells[days[2]].length, 0); // Saturday gaps aren't gaps
  assert.equal(notPlaced(rows, days[0]), 1);
  assert.equal(notPlaced(rows, days[2]), 0);
  console.log("by-job grouping ok");
}
