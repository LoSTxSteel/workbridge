import Link from "next/link";
import { AlertTriangle, ChevronRight, Clock } from "lucide-react";
import { dueLabel, formatDate, urgency } from "@/lib/dates";
import type { Reminder } from "@/lib/dashboard";
import { Badge, URGENCY_TONE } from "./ui";

export function AttentionPanel({ reminders, today }: { reminders: Reminder[]; today: Date }) {
  const sorted = [...reminders].sort((a, b) => a.due.getTime() - b.due.getTime());
  const overdue = sorted.filter((r) => urgency(r.due, today) === "overdue").length;
  const soon = sorted.filter((r) => urgency(r.due, today) === "soon").length;

  return (
    <section className="flex flex-col rounded-2xl border border-slate-200 bg-card shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <AlertTriangle className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">Needs your attention</h2>
            <p className="text-sm text-slate-500">
              <span className="font-medium text-red-600">{overdue} overdue</span> ·{" "}
              <span className="font-medium text-amber-600">{soon} due this week</span>
            </p>
          </div>
        </div>
        <Link href="/timesheets" className="hidden shrink-0 text-sm font-medium text-brand-600 hover:text-brand-500">
          View all
        </Link>
      </div>
      <ul className="divide-y divide-slate-100 lg:max-h-[640px] lg:overflow-y-auto">
        {sorted.map((r) => {
          const u = urgency(r.due, today);
          const bar = u === "overdue" ? "bg-red-500" : u === "soon" ? "bg-amber-400" : "bg-slate-200";
          return (
            <li key={r.id}>
              <Link href={r.href} className="group relative flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                <span className={`absolute inset-y-2 left-0 w-1 rounded-r ${bar}`} aria-hidden />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{r.title}</p>
                  <p className="truncate text-xs text-slate-500">{r.detail}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <Badge tone={URGENCY_TONE[u]}>{dueLabel(r.due, today)}</Badge>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" aria-hidden />
                      {formatDate(r.due)}
                    </span>
                    <span className="text-slate-400">{r.category}</span>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500" aria-hidden />
              </Link>
            </li>
          );
        })}
        {sorted.length === 0 && <li className="px-5 py-6 text-sm text-slate-500">Nothing needs your attention right now.</li>}
      </ul>
    </section>
  );
}
