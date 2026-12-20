import Link from "next/link";
import { Card, Stat } from "./ui";
import { formatMoney } from "@/lib/dates";
import { offHireScore, type OffHireRow } from "@/lib/offHire";
import { createClient } from "@/lib/supabase/server";

/** This year's off-hire record: back on time, what late returns cost, and what's overdue now. */
export async function OffHireCard() {
  const now = new Date();
  const today = now.toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const from = `${today.slice(0, 4)}-01-01`;
  const { data } = await (await createClient())
    .from("hires")
    .select("start_date, expected_return, actual_return, rate, rate_period")
    .or(`actual_return.is.null,actual_return.gte.${from}`)
    .limit(2000);
  const s = offHireScore((data ?? []) as OffHireRow[], from, today);
  if (!s.returned && !s.overdue) return null; // nothing to score yet

  return (
    <Card title="Off-hire record" subtitle={`This year, for machines with a return date`} href="/hire-returns">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Back on time" value={s.returned ? `${s.onTime} of ${s.returned}` : "–"} />
        <Stat label="Late returns cost" value={formatMoney(s.lateCost)} tone={s.lateCost ? "amber" : undefined} />
        <Stat label="Overdue now" value={s.overdue} tone={s.overdue ? "red" : undefined} />
        <Stat label="Overdue costing" value={s.overdue ? `${formatMoney(s.overduePerDay)}/day` : "£0"} tone={s.overdue ? "red" : undefined} />
      </div>
      <p className="mt-3 text-sm text-slate-600">
        {s.overdue
          ? <>Machines past their return date have cost {formatMoney(s.overdueCost)} so far. <Link href="/hire-returns" className="font-medium text-brand-600 hover:text-brand-500">Off-hire them now</Link>.</>
          : s.late ? "Nothing overdue right now. Set a return date on every hire to get a reminder before it's due."
          : "Every machine went back on time this year. Nothing overdue."}
      </p>
    </Card>
  );
}
