export const LEAVE_KINDS: Record<string, string> = { holiday: "Holiday", sick: "Sick", unpaid: "Unpaid leave", other: "Other" };

/** Working days (Mon–Fri) from start to end, counting both. */
export function workingDays(start: string, end: string): number {
  let n = 0;
  for (let d = new Date(`${start}T12:00:00`); d <= new Date(`${end}T12:00:00`); d.setDate(d.getDate() + 1)) if (d.getDay() % 6 !== 0) n++;
  return n;
}
