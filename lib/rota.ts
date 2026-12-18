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
