"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { cisDeduction } from "@/lib/cis";
import { payCis, type CisState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const gbp = (n: number) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });

export function PayForm({ subs, jobs, today }: { subs: { id: string; name: string; rate: number; label: string }[]; jobs: { id: string; name: string }[]; today: string }) {
  const [state, action] = useActionState<CisState, FormData>(payCis, undefined);
  const [subId, setSubId] = useState(subs[0]?.id ?? "");
  const [gross, setGross] = useState("");
  const [materials, setMaterials] = useState("");
  const sub = subs.find((s) => s.id === subId);
  const num = (v: string) => Number(v.replace(/[£,\s]/g, "")) || 0;
  const c = sub ? cisDeduction(num(gross), num(materials), sub.rate) : null;

  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-slate-700">Subcontractor
        <select name="employee_id" value={subId} onChange={(e) => setSubId(e.target.value)} className={field}>
          {subs.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.label})</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium text-slate-700">Payment date<input type="date" name="date" defaultValue={today} required className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Their invoice, excluding VAT (£)
        <input name="gross" value={gross} onChange={(e) => setGross(e.target.value)} inputMode="decimal" required placeholder="1000.00" className={field} />
      </label>
      <label className="block text-sm font-medium text-slate-700">Of which materials (£)
        <input name="materials" value={materials} onChange={(e) => setMaterials(e.target.value)} inputMode="decimal" placeholder="0.00" className={field} />
        <span className="mt-1 block text-xs font-normal text-slate-500">Materials they bought for the job. No tax is held back on these.</span>
      </label>
      <label className="block text-sm font-medium text-slate-700">Job (optional)
        <select name="job_id" defaultValue="" className={field}><option value="">—</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select>
      </label>
      <label className="block text-sm font-medium text-slate-700">Their invoice number (optional)<input name="reference" maxLength={100} className={field} /></label>

      {c && (
        <dl className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-4 text-center text-sm sm:col-span-2">
          <div><dt className="text-slate-500">Labour</dt><dd className="font-semibold text-slate-900">{gbp(c.labour)}</dd></div>
          <div><dt className="text-slate-500">Hold back for HMRC ({sub!.rate}%)</dt><dd className="font-semibold text-amber-700">{gbp(c.deduction)}</dd></div>
          <div><dt className="text-slate-500">Pay the subcontractor</dt><dd className="text-lg font-bold text-emerald-700">{gbp(c.payable)}</dd></div>
        </dl>
      )}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Record payment</SubmitButton>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  );
}
