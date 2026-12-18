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
export const JOB_TONES = [
  "bg-sky-100 text-sky-900 border-sky-200",
  "bg-violet-100 text-violet-900 border-violet-200",
  "bg-emerald-100 text-emerald-900 border-emerald-200",
  "bg-rose-100 text-rose-900 border-rose-200",
  "bg-teal-100 text-teal-900 border-teal-200",
  "bg-orange-100 text-orange-900 border-orange-200",
  "bg-indigo-100 text-indigo-900 border-indigo-200",
  "bg-lime-100 text-lime-900 border-lime-200",
];
export function jobTone(jobId: string): string {
  let h = 0;
  for (const ch of jobId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return JOB_TONES[h % JOB_TONES.length];
}
