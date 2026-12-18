// What a manager picked in a rota cell: a job, a place they typed, or clear the day.
import { isUuid } from "./validate";

export type RotaCell = { clear: true } | { job_id: string; place: null; note: string | null } | { job_id: null; place: string; note: string | null } | { error: string };

export const PLACES = ["Yard", "Office", "Training", "Off"];

export function parseRotaCell(choice: string, placeRaw: string, noteRaw: string): RotaCell {
  const note = noteRaw.trim().slice(0, 200) || null;
  if (choice === "clear") return { clear: true };
  if (choice.startsWith("job:")) {
    const id = choice.slice(4);
    return isUuid(id) ? { job_id: id, place: null, note } : { error: "Pick a job from the list." };
  }
  const place = (choice === "other" ? placeRaw : choice).trim();
  if (!place) return { error: "Type where they are, e.g. Yard." };
  if (place.length > 60) return { error: "Keep the place under 60 letters." };
  return { job_id: null, place, note };
}

// Each job gets its own colour so a glance shows who's on the same site. Same job, same colour, every week.
// Full class names (not built from parts) so Tailwind keeps them.
export const JOB_TONES = [
  { bar: "border-l-sky-500", dot: "bg-sky-500" },
  { bar: "border-l-violet-500", dot: "bg-violet-500" },
  { bar: "border-l-emerald-500", dot: "bg-emerald-500" },
  { bar: "border-l-rose-500", dot: "bg-rose-500" },
  { bar: "border-l-teal-500", dot: "bg-teal-500" },
  { bar: "border-l-orange-500", dot: "bg-orange-500" },
  { bar: "border-l-indigo-500", dot: "bg-indigo-500" },
  { bar: "border-l-lime-600", dot: "bg-lime-600" },
];
export function jobTone(jobId: string) {
  let h = 0;
  for (const ch of jobId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return JOB_TONES[h % JOB_TONES.length];
}

// ---- "By job" view: one row per job (plus other places, leave and not placed), people in each day's cell. ----
export type RotaEntry = { employee_id: string; full_name: string; day: string; kind: "job" | "place" | "leave" | "auto" | "none"; job_id: string | null; label: string | null; note: string | null };
export type JobRow = { key: string; label: string; kind: "job" | "place" | "leave" | "none"; jobId?: string; cells: Record<string, RotaEntry[]> };

const isWeekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00`).getDay());

export function groupByJob(rows: RotaEntry[], jobs: { id: string; name: string }[], days: string[]): JobRow[] {
  const empty = () => Object.fromEntries(days.map((d) => [d, [] as RotaEntry[]]));
  const byJob = new Map<string, JobRow>(jobs.map((j) => [j.id, { key: `job:${j.id}`, label: j.name, kind: "job" as const, jobId: j.id, cells: empty() }]));
  const places: JobRow = { key: "place", label: "Other places", kind: "place", cells: empty() };
  const leave: JobRow = { key: "leave", label: "On leave", kind: "leave", cells: empty() };
  const none: JobRow = { key: "none", label: "Not placed", kind: "none", cells: empty() };
  for (const r of rows) {
    if (!(r.day in none.cells)) continue;
    if ((r.kind === "job" || r.kind === "auto") && r.job_id) {
      if (!byJob.has(r.job_id)) byJob.set(r.job_id, { key: `job:${r.job_id}`, label: r.label ?? "Job", kind: "job", jobId: r.job_id, cells: empty() });
      byJob.get(r.job_id)!.cells[r.day].push(r);
    } else if (r.kind === "place") places.cells[r.day].push(r);
    else if (r.kind === "leave") leave.cells[r.day].push(r);
    else if (!isWeekend(r.day)) none.cells[r.day].push(r); // weekends off unless someone is placed
  }
  const used = (g: JobRow) => days.some((d) => g.cells[d].length > 0);
  // Jobs with people first (busiest first), then the rest so you can drop people onto them.
  const jobRows = [...byJob.values()].sort((a, b) => Number(used(b)) - Number(used(a)) || a.label.localeCompare(b.label));
  return [...jobRows, ...[places, leave, none].filter(used)];
}

/** People with nothing set on a weekday: the gaps a manager needs to fill. */
export function notPlaced(rows: RotaEntry[], day: string): number {
  return isWeekend(day) ? 0 : rows.filter((r) => r.day === day && r.kind === "none").length;
}
