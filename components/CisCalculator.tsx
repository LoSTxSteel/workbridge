"use client";

import { useState } from "react";
import { CIS_STATUS, cisDeduction, cisMonth } from "@/lib/cis";

const gbp = (n: number) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
const num = (s: string) => Math.max(0, Number(s.replace(/[£,\s]/g, "")) || 0);
const ukDate = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Free CIS deduction calculator: labour × rate, materials untouched, VAT left out. Same maths as the app. */
export function CisCalculator() {
  const [total, setTotal] = useState("1200");
  const [materials, setMaterials] = useState("200");
  const [rate, setRate] = useState<number>(20);
  const [paidOn, setPaidOn] = useState(() => new Date().toISOString().slice(0, 10));

  const t = num(total);
  const m = Math.min(num(materials), t);
  const { labour, deduction, payable } = cisDeduction(t, m, rate);
  const month = paidOn ? cisMonth(paidOn) : null;
  const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";

  return (
    <div className="not-prose grid gap-6 rounded-xl border border-slate-200 bg-slate-50 p-5 sm:p-6 md:grid-cols-2">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <label className="block text-sm font-medium text-slate-700">
          Subcontractor&apos;s invoice, before VAT
          <input inputMode="decimal" value={total} onChange={(e) => setTotal(e.target.value)} className={field} aria-describedby="total-hint" />
          <span id="total-hint" className="mt-1 block text-xs text-slate-500">The whole amount for labour and materials. Leave VAT out.</span>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Materials on the invoice
          <input inputMode="decimal" value={materials} onChange={(e) => setMaterials(e.target.value)} className={field} aria-describedby="mat-hint" />
          <span id="mat-hint" className="mt-1 block text-xs text-slate-500">What they paid for materials and plant hire. No tax is taken off this part.</span>
        </label>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">Their CIS status</legend>
          <div className="mt-2 grid gap-2">
            {CIS_STATUS.map((s) => (
              <label key={s.value} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${rate === s.rate ? "border-brand-600 bg-card font-semibold text-slate-900" : "border-slate-200 bg-card text-slate-700"}`}>
                <input type="radio" name="rate" checked={rate === s.rate} onChange={() => setRate(s.rate)} className="accent-brand-600" />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-medium text-slate-700">
          Date you pay them
          <input type="date" value={paidOn} onChange={(e) => setPaidOn(e.target.value)} className={field} />
        </label>
      </form>

      <div aria-live="polite" className="space-y-3 rounded-xl bg-card p-5 shadow-sm ring-1 ring-slate-200">
        <p className="text-sm text-slate-500">Labour (what the deduction is worked out on)</p>
        <p className="text-lg font-semibold text-slate-900">{gbp(labour)}</p>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-sm text-slate-500">CIS deduction at {rate}%: you pay this to HMRC</p>
          <p className="text-2xl font-bold text-red-700">{gbp(deduction)}</p>
        </div>
        <div className="border-t border-slate-200 pt-3">
          <p className="text-sm text-slate-500">You pay the subcontractor</p>
          <p className="text-3xl font-extrabold text-brand-600">{gbp(payable)}</p>
          <p className="text-xs text-slate-500">plus any VAT on their invoice</p>
        </div>
        {month && (
          <p className="border-t border-slate-200 pt-3 text-sm text-slate-600">
            This goes on the CIS return for the tax month <strong>{ukDate(month.start)} to {ukDate(month.end)}</strong>. File the return and pay HMRC by <strong>{ukDate(month.returnDue)}</strong> (the 22nd if you pay electronically).
          </p>
        )}
      </div>
    </div>
  );
}
