"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { returnHires, type ReturnState } from "./actions";

type Hire = { id: string; machine: string; supplier: string | null; start_date: string; expected_return: string | null; job: string | null };

export function ReturnsForm({ hires, today }: { hires: Hire[]; today: string }) {
  const [state, action] = useActionState<ReturnState, FormData>(returnHires, undefined);
  const field = "rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";
  return (
    <form action={action} className="space-y-5">
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">1. Tick the machines going back</legend>
        <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-card">
          {hires.map((h) => (
            <li key={h.id}>
              <label className="flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50 has-[:checked]:bg-mint">
                <input type="checkbox" name="hire" value={h.id} className="mt-1 h-4 w-4" />
                <span className="min-w-0 text-sm">
                  <span className="block font-medium text-slate-900">{h.machine}</span>
                  <span className="block text-xs text-slate-500">
                    {[h.supplier, h.job && `on ${h.job}`, `out since ${h.start_date.split("-").reverse().join("/")}`, h.expected_return && `due back ${h.expected_return.split("-").reverse().join("/")}`].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">2. Have they gone back yet?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 bg-card p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-mint">
            <input type="radio" name="mode" value="returned" defaultChecked className="mt-0.5" />
            <span><span className="font-medium text-slate-900">Yes, already returned</span><span className="block text-xs text-slate-500">Hire costs stop on the date below.</span></span>
          </label>
          <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 bg-card p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-mint">
            <input type="radio" name="mode" value="booked" className="mt-0.5" />
            <span><span className="font-medium text-slate-900">Not yet, being collected</span><span className="block text-xs text-slate-500">Sets the due-back date and reminds you.</span></span>
          </label>
        </div>
      </fieldset>
      <label className="block text-sm font-semibold text-slate-900">
        3. Date
        <input type="date" name="date" required defaultValue={today} className={`${field} mt-1 block w-full sm:w-56`} />
      </label>
      <SubmitButton className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Save returns</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
