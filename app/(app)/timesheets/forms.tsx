"use client";

import { useActionState, useState } from "react";
import type { TimeState } from "./actions";

type Action = (state: TimeState, fd: FormData) => Promise<TimeState>;
type Opt = { id: string; label: string };
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const button = "rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-60";

function Message({ state }: { state: TimeState }) {
  if (state?.error) return <p role="alert" className="text-sm text-red-600">{state.error}</p>;
  if (state?.ok) return <p role="status" className="text-sm text-emerald-600">{state.ok}</p>;
  return null;
}

export function ClockInForm({ action, jobs }: { action: Action; jobs: Opt[] }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Job (optional)
        <select name="job_id" className={field}>
          <option value="">— No specific job —</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
        </select>
      </label>
      <button disabled={pending} className={`${button} w-full bg-emerald-600 hover:bg-emerald-500 sm:w-auto`}>{pending ? "Clocking in…" : "Clock in"}</button>
      <Message state={state} />
    </form>
  );
}

export function ClockOutForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Breaks taken (minutes)
          <input name="break_minutes" type="number" min={0} max={600} step={5} defaultValue={30} className={field} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Notes (optional)
          <input name="notes" maxLength={1000} className={field} />
        </label>
      </div>
      <button disabled={pending} className={`${button} w-full bg-red-600 hover:bg-red-500 sm:w-auto`}>{pending ? "Clocking out…" : "Clock out and submit"}</button>
      <Message state={state} />
    </form>
  );
}

// Browsers give datetime-local values in the user's own time; convert to exact times before sending.
const toLocalInput = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function EntryForm({
  action,
  employees,
  jobs,
  initial,
  submitLabel,
}: {
  action: Action;
  employees?: Opt[];
  jobs?: Opt[];
  initial?: { clock_in: string; clock_out: string | null; break_minutes: number };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [start, setStart] = useState(toLocalInput(initial?.clock_in));
  const [end, setEnd] = useState(toLocalInput(initial?.clock_out));
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {employees && (
        <label className="block text-sm font-medium text-slate-700">
          Employee
          <select name="employee_id" required className={field}>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.label}</option>)}
          </select>
        </label>
      )}
      {jobs && (
        <label className="block text-sm font-medium text-slate-700">
          Job
          <select name="job_id" className={field}>
            <option value="">—</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.label}</option>)}
          </select>
        </label>
      )}
      <label className="block text-sm font-medium text-slate-700">
        Started
        <input type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Finished
        <input type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Breaks (minutes)
        <input name="break_minutes" type="number" min={0} max={600} step={5} defaultValue={initial?.break_minutes ?? 30} className={field} />
      </label>
      <input type="hidden" name="clock_in" value={start ? new Date(start).toISOString() : ""} />
      <input type="hidden" name="clock_out" value={end ? new Date(end).toISOString() : ""} />
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-3">
        <button disabled={pending} className={`${button} bg-brand-600 hover:bg-brand-500`}>{pending ? "Saving…" : submitLabel}</button>
        <Message state={state} />
      </div>
    </form>
  );
}
