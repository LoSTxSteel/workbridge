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
