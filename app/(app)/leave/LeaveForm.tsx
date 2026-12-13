"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { LEAVE_KINDS } from "@/lib/leave";
import { requestLeave, type LeaveState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";

export function LeaveForm({ people, today }: { people: { id: string; full_name: string }[] | null; today: string }) {
  const [state, action] = useActionState<LeaveState, FormData>(requestLeave, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      {people && (
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">
          Who is it for
          <select name="employee_id" required className={field}>
            <option value="">Choose…</option>
            {people.map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
          </select>
        </label>
      )}
      <label className="text-sm font-medium text-slate-700">First day off<input type="date" name="start_date" required min={people ? undefined : today} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Last day off<input type="date" name="end_date" required className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Type
        <select name="kind" className={field}>{Object.entries(LEAVE_KINDS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </label>
      <label className="text-sm font-medium text-slate-700">Note <span className="font-normal text-slate-500">(optional)</span><input name="note" maxLength={500} placeholder="e.g. Family holiday" className={field} /></label>
      <div className="sm:col-span-2">
        <SubmitButton className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">{people ? "Add leave" : "Apply for leave"}</SubmitButton>
        {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-2 text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
