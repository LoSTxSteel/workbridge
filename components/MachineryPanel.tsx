import Link from "next/link";
import { dueLabel, formatMoney, urgency } from "@/lib/dates";
import type { Hire } from "@/lib/dashboard";
import { Badge, Card, Stat, URGENCY_TONE } from "./ui";

export function MachineryPanel({ hires, today }: { hires: Hire[]; today: Date }) {
  const sorted = [...hires].sort((a, b) => (a.returnDue?.getTime() ?? Infinity) - (b.returnDue?.getTime() ?? Infinity));
  const overdue = hires.filter((h) => h.returnDue && urgency(h.returnDue, today) === "overdue").length;
  const dueThisWeek = hires.filter((h) => h.returnDue && urgency(h.returnDue, today) === "soon").length;
  const costToDate = hires.reduce((s, h) => s + h.costToDate, 0);

  return (
    <Card title="Machinery on hire" subtitle={`${formatMoney(costToDate)} hire costs to date`} href="/machinery">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="On hire" value={hires.length} />
        <Stat label="Returns this week" value={dueThisWeek} tone={dueThisWeek ? "amber" : undefined} />
        <Stat label="Overdue" value={overdue} tone={overdue ? "red" : undefined} />
      </div>
      <ul className="mt-4 divide-y divide-slate-100">
        {sorted.map((h) => (
          <li key={h.id}>
            <Link href={`/machinery/${h.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{h.machine}</p>
                <p className="truncate text-xs text-slate-500">
                  {h.supplier} · {h.job}
                </p>
              </div>
              <div className="text-right">
                {h.returnDue ? (
                  <Badge tone={URGENCY_TONE[urgency(h.returnDue, today)]}>{dueLabel(h.returnDue, today).replace("Due", "Return")}</Badge>
                ) : (
                  <Badge tone="blue">No return date</Badge>
                )}
                <p className="mt-1 text-xs text-slate-500">{h.rateLabel}</p>
              </div>
            </Link>
          </li>
        ))}
        {hires.length === 0 && (
          <li className="py-2 text-sm text-slate-500">
            Nothing on hire. <Link href="/machinery/new" className="font-medium text-brand-600 hover:text-brand-500">Record a hire</Link>
          </li>
        )}
      </ul>
    </Card>
  );
}
