"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowDownRight, ArrowUpRight, Info } from "lucide-react";
import type { MoneyRow } from "@/lib/dashboard";
import { formatMoney } from "@/lib/dates";
import { buckets, fromMoneyRows, periodRange, summarise, type Period, type Range } from "@/lib/finance";

const PERIODS: { id: Period; label: string }[] = [
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "quarter", label: "This quarter" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Custom" },
];

const toInput = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const fromInput = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

export function FinanceOverview({ rows }: { rows: MoneyRow[] }) {
  const today = useMemo(() => new Date(), []);
  const { transactions, invoices } = useMemo(() => fromMoneyRows(rows), [rows]);
  const [period, setPeriod] = useState<Period>("month");
  const [custom, setCustom] = useState<Range>(() => periodRange("quarter", today));

  const range = period === "custom" ? custom : periodRange(period, today);
  const s = summarise(transactions, invoices, range, today);
  const chart = buckets(transactions, range);

  return (
    <section className="rounded-2xl border border-slate-200 bg-card shadow-sm">
      <div className="flex flex-col gap-3 px-5 pt-5 2xl:flex-row 2xl:items-start 2xl:justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Financial overview</h2>
          <p className="mt-0.5 text-sm text-slate-500">Cash in and out, and estimated profit, for the selected period</p>
        </div>
        <div className="flex w-fit flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                period === p.id ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {period === "custom" && (
        <div className="flex flex-wrap items-end gap-3 px-5 pt-4 text-sm">
          <label className="flex flex-col gap-1 text-slate-600">
            From
            <input
              type="date"
              value={toInput(custom.from)}
              max={toInput(custom.to)}
              onChange={(e) => e.target.value && setCustom({ ...custom, from: fromInput(e.target.value) })}
              className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-slate-900"
            />
          </label>
          <label className="flex flex-col gap-1 text-slate-600">
            To
            <input
              type="date"
              value={toInput(custom.to)}
              min={toInput(custom.from)}
              max={toInput(today)}
              onChange={(e) => e.target.value && setCustom({ ...custom, to: fromInput(e.target.value) })}
              className="rounded-lg border border-slate-300 bg-card px-3 py-1.5 text-slate-900"
            />
          </label>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 p-5 xl:grid-cols-4">
        <Kpi label="Money received" value={formatMoney(s.received)} icon="in" />
        <Kpi label="Money spent" value={formatMoney(s.spent)} icon="out" />
        <Kpi
          label="Net cash flow"
          value={formatMoney(s.netCash)}
          tone={s.netCash >= 0 ? "green" : "red"}
          hint="Money received minus money spent. This is cash flow, not profit."
        />
        <Kpi
          label="Outstanding invoices"
          value={formatMoney(s.outstanding)}
          sub={`${s.outstandingCount} unpaid · ${s.overdueCount} overdue`}
          tone={s.overdueCount > 0 ? "red" : undefined}
        />
      </div>

      <div className="mx-5 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
        <span className="text-slate-600">
          Income recorded: <strong className="text-slate-900">{formatMoney(s.invoiced)}</strong>
        </span>
        <span className="text-slate-600">
          Estimated profit:{" "}
          <strong className={s.estimatedProfit >= 0 ? "text-emerald-600" : "text-red-600"}>{formatMoney(s.estimatedProfit)}</strong>
        </span>
        <span className="flex items-center gap-1 text-xs text-slate-500">
          <Info className="h-3.5 w-3.5" aria-hidden />
          Estimate = income recorded (paid or owed) minus costs paid in this period. Not a substitute for your accountant&apos;s figures.
        </span>
      </div>

      <div className="h-72 px-2 pb-4 pt-5 sm:px-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chart} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--color-slate-200)" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-slate-500)" }} minTickGap={12} />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={52}
              tick={{ fontSize: 11, fill: "var(--color-slate-500)" }}
              tickFormatter={(v: number) => (v >= 1000 ? `£${Math.round(v / 1000)}k` : `£${v}`)}
            />
            <Tooltip
              formatter={(v) => formatMoney(Number(v))}
              cursor={{ fill: "var(--color-slate-100)" }}
              contentStyle={{ background: "var(--color-card)", border: "1px solid var(--color-slate-200)", borderRadius: 8, color: "var(--color-slate-900)" }}
            />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
            <Bar dataKey="income" name="Money received" fill="#10b981" radius={[4, 4, 0, 0]} />
            <Bar dataKey="spending" name="Money spent" fill="var(--color-slate-400)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Kpi({
  label,
  value,
  sub,
  tone,
  icon,
  hint,
}: {
  label: string;
  value: string;
  sub?: string;
  tone?: "green" | "red";
  icon?: "in" | "out";
  hint?: string;
}) {
  const colour = tone === "green" ? "text-emerald-600" : tone === "red" ? "text-red-600" : "text-slate-900";
  return (
    <div className="rounded-xl border border-slate-200 px-4 py-3" title={hint}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
        {icon === "in" && <ArrowDownRight className="h-3.5 w-3.5 text-emerald-600" aria-hidden />}
        {icon === "out" && <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" aria-hidden />}
        {label}
      </p>
      <p className={`mt-1 text-xl font-semibold tracking-tight sm:text-2xl ${colour}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
      {hint && <p className="mt-0.5 text-xs text-slate-500">Cash flow, not profit</p>}
    </div>
  );
}
