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


/** A hired machine's share on one job: day rate × days it was on the job (weekly rates split per day),
 *  counting only days it was actually on hire. */
export function hireOnJob(h: HireLike, onJob: string, offJob: string | null, today: Date) {
  const start = onJob > h.start_date ? onJob : h.start_date;
  const ends = [offJob, h.actual_return].filter((d): d is string => !!d);
  const end = ends.length ? ends.sort()[0] : null;
  const days = end && end < start ? 0 : hireDays({ start_date: start, actual_return: end, rate: null, rate_period: "day" }, today);
  const perDay = Number(h.rate ?? 0) / (h.rate_period === "week" ? 7 : 1);
  return { days, perDay: round2(perDay), cost: round2(days * perDay) };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
