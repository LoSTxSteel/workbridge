"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { addMyExpense, type MyExpenseState } from "./actions";
import { ScanDocument } from "@/components/ScanDocument";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";
type Opt = { value: string; label: string };

export function MyExpenseForm({ categories, paidWith, jobs, today }: { categories: Opt[]; paidWith: Opt[]; jobs: { id: string; name: string }[]; today: string }) {
  const [state, action] = useActionState<MyExpenseState, FormData>(addMyExpense, undefined);
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <ScanDocument kind="receipt" today={today} />
      <label className="text-sm font-medium text-slate-700 sm:col-span-2">What was it for<input name="description" required maxLength={200} placeholder="e.g. Diesel for the dumper" className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Category<select name="category" required className={field}>{categories.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <label className="text-sm font-medium text-slate-700">Total paid, inc VAT (£)<input name="amount" inputMode="decimal" required className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Date<input name="date" type="date" required defaultValue={today} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Where from <span className="font-normal text-slate-500">(optional)</span><input name="supplier" maxLength={200} placeholder="e.g. Shell" className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Job <span className="font-normal text-slate-500">(optional)</span>
        <select name="job_id" defaultValue="" className={field}><option value="">—</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select>
      </label>
      <label className="text-sm font-medium text-slate-700">Paid with<select name="paid_with" defaultValue="own" required className={field}>{paidWith.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
      <div className="sm:col-span-2">
        <SubmitButton className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Save expense</SubmitButton>
        <p className="mt-2 text-xs text-slate-500">Keep the receipt. If you paid with your own money, your manager is told you need paying back.</p>
        {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-2 text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
