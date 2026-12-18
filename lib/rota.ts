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
  { block: "bg-sky-50 text-sky-950 border-l-sky-500 dark:bg-sky-400/15 dark:text-sky-100", dot: "bg-sky-500" },
  { block: "bg-violet-50 text-violet-950 border-l-violet-500 dark:bg-violet-400/15 dark:text-violet-100", dot: "bg-violet-500" },
  { block: "bg-emerald-50 text-emerald-950 border-l-emerald-500 dark:bg-emerald-400/15 dark:text-emerald-100", dot: "bg-emerald-500" },
  { block: "bg-rose-50 text-rose-950 border-l-rose-500 dark:bg-rose-400/15 dark:text-rose-100", dot: "bg-rose-500" },
  { block: "bg-teal-50 text-teal-950 border-l-teal-500 dark:bg-teal-400/15 dark:text-teal-100", dot: "bg-teal-500" },
  { block: "bg-orange-50 text-orange-950 border-l-orange-500 dark:bg-orange-400/15 dark:text-orange-100", dot: "bg-orange-500" },
  { block: "bg-indigo-50 text-indigo-950 border-l-indigo-500 dark:bg-indigo-400/15 dark:text-indigo-100", dot: "bg-indigo-500" },
  { block: "bg-lime-50 text-lime-950 border-l-lime-600 dark:bg-lime-400/15 dark:text-lime-100", dot: "bg-lime-600" },
];
export function jobTone(jobId: string) {
  let h = 0;
  for (const ch of jobId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return JOB_TONES[h % JOB_TONES.length];
}

export type RotaEntry = { employee_id: string; full_name: string; day: string; kind: "job" | "place" | "leave" | "auto" | "none"; job_id: string | null; label: string | null; note: string | null };
