"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatMoney } from "@/lib/dates";
import type { Bucket } from "@/lib/finance";

export function MonthlyChart({ data }: { data: Bucket[] }) {
  return (
    <div className="h-72">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-slate-200)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "var(--color-slate-500)" }} minTickGap={12} />
          <YAxis tickLine={false} axisLine={false} width={52} tick={{ fontSize: 11, fill: "var(--color-slate-500)" }} tickFormatter={(v: number) => (v >= 1000 ? `£${Math.round(v / 1000)}k` : `£${v}`)} />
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
  );
}
