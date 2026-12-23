"use client";

import { useActionState, useState } from "react";
import { addVariation, createValuation, type ValState } from "@/app/(app)/[section]/[id]/valuationActions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const label = "block text-sm font-medium text-slate-700";
const button = "rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60";
const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const num = (s: string) => Number(s.replace(/[£,\s]/g, "")) || 0;

function Result({ state }: { state: ValState }) {
  return <p aria-live="polite" className="text-sm">{state?.error && <span role="alert" className="text-red-600">{state.error}</span>}{state?.ok && <span className="text-emerald-700">{state.ok}</span>}</p>;
}

export function VariationForm({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState(addVariation.bind(null, jobId), undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_9rem_9rem_auto] sm:items-end">
      <label className={label}>Description<input name="description" required maxLength={1000} placeholder="e.g. Extra 20m of 150mm drain to plot 14" className={field} /></label>
      <label className={label}>Amount (£, net)<input name="amount" required inputMode="decimal" placeholder="e.g. 1850 or -400" className={field} /></label>
      <label className={label}>Status<select name="status" className={field}><option value="pending">Waiting for approval</option><option value="approved">Approved</option></select></label>
      <button disabled={pending} className={button}>{pending ? "Adding…" : "Add"}</button>
      <div className="sm:col-span-4"><Result state={state} /></div>
    </form>
  );
}

export function ValuationForm({ jobId, contractSum, approved, previous, nextNumber }: { jobId: string; contractSum: number; approved: number; previous: number; nextNumber: number }) {
  const [state, action, pending] = useActionState(createValuation.bind(null, jobId), undefined);
  const [done, setDone] = useState("");
  const [vars, setVars] = useState(approved ? String(approved) : "");
  const gross = num(done) + num(vars);
  const pct = contractSum > 0 && done ? Math.round((num(done) / contractSum) * 1000) / 10 : null;
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>Valuation date<input type="date" name="valued_on" required defaultValue={new Date().toLocaleDateString("en-CA")} className={field} /></label>
        <label className={label}>Retention kept back by the customer <span className="font-normal text-slate-400">(%, optional)</span><input name="retention_rate" inputMode="decimal" placeholder="e.g. 5" className={field} /></label>
        <label className={label}>Contract work done to date (£)
          <input name="contract_done" required inputMode="decimal" value={done} onChange={(e) => setDone(e.target.value)} placeholder={contractSum ? `of ${gbp(contractSum)}` : "e.g. 45000"} className={field} />
          {pct !== null && <span className="mt-1 block text-xs font-normal text-slate-500">{pct}% of the contract sum</span>}
          {contractSum > 0 && (
            <span className="mt-2 flex flex-wrap gap-1">
              {[25, 50, 75, 100].map((p) => <button key={p} type="button" onClick={() => setDone(String(Math.round(contractSum * p) / 100))} className="rounded border border-slate-300 px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-slate-50">{p}%</button>)}
            </span>
          )}
        </label>
        <label className={label}>Approved variations done to date (£)
          <input name="variations_done" inputMode="decimal" value={vars} onChange={(e) => setVars(e.target.value)} placeholder="0" className={field} />
          <span className="mt-1 block text-xs font-normal text-slate-500">Approved so far: {gbp(approved)}</span>
        </label>
      </div>
      <label className={label}>Notes <span className="font-normal text-slate-400">(optional, kept with the valuation)</span><input name="notes" maxLength={2000} className={field} /></label>
      <dl className="grid gap-2 rounded-lg bg-slate-50 p-4 text-sm sm:grid-cols-3">
        <div><dt className="text-xs text-slate-500">Gross value to date</dt><dd className="font-semibold text-slate-900">{gbp(gross)}</dd></div>
        <div><dt className="text-xs text-slate-500">Less previous valuations</dt><dd className="font-semibold text-slate-900">−{gbp(previous)}</dd></div>
        <div><dt className="text-xs text-slate-500">This valuation (before VAT)</dt><dd className="text-lg font-semibold text-brand-600">{gbp(Math.max(0, gross - previous))}</dd></div>
      </dl>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>{pending ? "Saving…" : `Save valuation No. ${nextNumber} and make the invoice`}</button>
        <Result state={state} />
      </div>
      <p className="text-xs text-slate-500">This makes a draft invoice for the amount above. Check the VAT, CIS and labour lines on it before you send it.</p>
    </form>
  );
}
