// How well plant goes back on time: machines returned on or before their return date, what late returns cost,
// and what's overdue right now. Weekly rates are spread over 7 days.

export type OffHireRow = { start_date: string; expected_return: string | null; actual_return: string | null; rate: string | number | null; rate_period: string };

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / DAY));
const perDay = (r: OffHireRow) => Number(r.rate ?? 0) / (r.rate_period === "week" ? 7 : 1);
const r2 = (n: number) => Math.round(n * 100) / 100;

/** from/today are YYYY-MM-DD. Returns counted from `from` to today. */
export function offHireScore(rows: OffHireRow[], from: string, today: string) {
  const back = rows.filter((r) => r.actual_return && r.expected_return && r.actual_return >= from && r.actual_return <= today);
  const late = back.filter((r) => r.actual_return! > r.expected_return!);
  const overdue = rows.filter((r) => !r.actual_return && r.expected_return && r.expected_return < today);
  return {
    returned: back.length,
    onTime: back.length - late.length,
    late: late.length,
    lateCost: r2(late.reduce((s, r) => s + days(r.expected_return!, r.actual_return!) * perDay(r), 0)),
    overdue: overdue.length,
    overduePerDay: r2(overdue.reduce((s, r) => s + perDay(r), 0)),
    overdueCost: r2(overdue.reduce((s, r) => s + days(r.expected_return!, today) * perDay(r), 0)),
  };
}
