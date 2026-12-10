// Cost calculations shared by job pages and the dashboard.

const DAY = 86_400_000;
const midnight = (v: string | Date) => {
  const d = typeof v === "string" ? new Date(`${v.slice(0, 10)}T00:00:00`) : v;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

export type HireLike = { start_date: string; actual_return: string | null; rate: string | number | null; rate_period: string };

/** Days on hire, counting the start and end days. Uses today while it's still out. */
export function hireDays(h: HireLike, today: Date) {
  const end = h.actual_return ? midnight(h.actual_return) : midnight(today);
  return Math.max(0, Math.round((end - midnight(h.start_date)) / DAY) + 1);
}

/** Cost so far. Weekly rates charge each started week in full, as most UK hire companies do. */
export function hireCost(h: HireLike, today: Date) {
  const rate = Number(h.rate ?? 0);
  const days = hireDays(h, today);
  return h.rate_period === "week" ? Math.ceil(days / 7) * rate : days * rate;
}

export type TimeLike = { clock_in: string; clock_out: string | null; break_minutes: number };

/** Hours worked on a finished entry, minus breaks (never negative). Open entries count as 0. */
export function hoursWorked(t: TimeLike) {
  if (!t.clock_out) return 0;
  const ms = new Date(t.clock_out).getTime() - new Date(t.clock_in).getTime();
  return Math.max(0, ms / 3_600_000 - t.break_minutes / 60);
}

/** Labour cost of one entry: hours × rate for hourly staff, one day's rate per entry for daily staff. */
export function labourCost(t: TimeLike, pay: { pay_type: string; pay_rate: string | number | null }) {
  const rate = Number(pay.pay_rate ?? 0);
  if (!t.clock_out) return 0;
  return pay.pay_type === "daily" ? rate : hoursWorked(t) * rate;
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
