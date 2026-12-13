// Week maths for the Calendar page. Dates are plain "YYYY-MM-DD" strings, so no time zones get involved.

const pad = (n: number) => String(n).padStart(2, "0");
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Monday of the week containing the given day (or today). Bad input falls back to today. */
export function weekStart(v?: string, today = new Date()): string {
  const d = v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? new Date(`${v}T00:00:00`) : new Date(today.getFullYear(), today.getMonth(), today.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return isoDay(d);
}

export function shift(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00`);
  d.setDate(d.getDate() + n);
  return isoDay(d);
}

/** A job is on a day if it has started and isn't past its finish (no finish date = ongoing). */
export function onDay(job: { start_date: string | null; due_date: string | null }, day: string) {
  return !!job.start_date && job.start_date <= day && (!job.due_date || job.due_date >= day);
}
