"use client";

import { useState } from "react";

const gbp = (n: number) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
const num = (s: string) => Math.max(0, Number(s.replace(/[£,%\s]/g, "")) || 0);
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

/** Adds whole months to a yyyy-mm-dd date, keeping to the last day of a shorter month. */
export function addMonths(iso: string, months: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}
const ukDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Free retention calculator: how much is held back, and when each half should come back. */
export function RetentionCalculator() {
  const [value, setValue] = useState("120000");
  const [rate, setRate] = useState("5");
  const [completion, setCompletion] = useState(() => new Date().toISOString().slice(0, 10));
  const [months, setMonths] = useState("12");
  const held = Math.round(num(value) * Math.min(num(rate), 100)) / 100;
  const half = Math.round(held * 50) / 100;
  const end = completion ? addMonths(completion, Math.min(Math.round(num(months)), 60)) : null;
  return (
    <div className="not-prose grid gap-6 rounded-lg border border-slate-200 bg-slate-50 p-5 sm:p-6 md:grid-cols-2">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label className="block text-sm font-medium text-slate-700">Value of the work, before VAT<input inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} className={field} /></label>
        <label className="block text-sm font-medium text-slate-700">Retention rate (%)<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className={field} /><span className="mt-1 block text-xs text-slate-500">Usually 3% to 5%. Check your contract.</span></label>
        <label className="block text-sm font-medium text-slate-700">Practical completion date<input type="date" value={completion} onChange={(e) => setCompletion(e.target.value)} className={field} /></label>
        <label className="block text-sm font-medium text-slate-700">Defects (rectification) period, in months<input inputMode="numeric" value={months} onChange={(e) => setMonths(e.target.value)} className={field} /><span className="mt-1 block text-xs text-slate-500">Often 12 months.</span></label>
      </form>
      <div className="space-y-3">
        <div className="rounded-lg bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-slate-500">Held back in total</p><p className="mt-1 text-3xl font-extrabold text-slate-900">{gbp(held)}</p></div>
        <div className="rounded-lg bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-slate-500">First half back at practical completion</p><p className="mt-1 text-xl font-bold text-slate-900">{gbp(half)}</p>{completion && <p className="text-sm text-slate-600">Due around {ukDate(completion)}</p>}</div>
        <div className="rounded-lg bg-card p-4 shadow-sm"><p className="text-xs font-semibold uppercase text-slate-500">Second half back at the end of the defects period</p><p className="mt-1 text-xl font-bold text-slate-900">{gbp(held - half)}</p>{end && <p className="text-sm text-slate-600">Due around {ukDate(end)}</p>}</div>
        <p className="text-xs text-slate-500">This is the common arrangement (half each time). Your contract may say something different, so check it.</p>
      </div>
    </div>
  );
}
