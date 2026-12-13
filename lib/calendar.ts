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

/** All Mondays whose week touches the month of `day` (a full month grid, 4 to 6 rows). */
export function monthWeeks(day: string): string[] {
  const first = `${day.slice(0, 7)}-01`;
  const next = new Date(`${first}T00:00:00`);
  next.setMonth(next.getMonth() + 1);
  const last = shift(isoDay(next), -1);
  const weeks: string[] = [];
  for (let w = weekStart(first); w <= last; w = shift(w, 7)) weeks.push(w);
  return weeks;
}

export type Span = { start_date: string | null; due_date: string | null };

/** Bars for one week: which columns (0-6) each job covers, packed into as few rows ("lanes") as possible. */
export function weekBars<T extends Span>(items: T[], monday: string) {
  const sunday = shift(monday, 6);
  const col = (d: string) => Math.round((Date.parse(`${d}T12:00:00`) - Date.parse(`${monday}T12:00:00`)) / 86_400_000);
  const bars = items
    .filter((j) => j.start_date && j.start_date <= sunday && (!j.due_date || j.due_date >= monday))
    .map((j) => ({ item: j, from: Math.max(0, col(j.start_date!)), to: j.due_date ? Math.min(6, col(j.due_date)) : 6, lane: 0, continues: !j.due_date || j.due_date > sunday, continued: j.start_date! < monday }))
    .sort((a, b) => a.from - b.from || b.to - b.from - (a.to - a.from));
  const laneEnds: number[] = [];
  for (const b of bars) {
    const free = laneEnds.findIndex((end) => end < b.from);
    b.lane = free === -1 ? laneEnds.length : free;
    laneEnds[b.lane] = b.to;
  }
  return bars;
}
