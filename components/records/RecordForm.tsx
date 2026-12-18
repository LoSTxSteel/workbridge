"use client";

import { useActionState, useState } from "react";
import type { Field } from "@/lib/resources";
import type { SaveState } from "@/app/(app)/[section]/actions";

export type Option = { value: string; label: string; customer?: string | null }; // customer: set on job options

const input =
  "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 sm:text-sm";

export function RecordForm({
  fields,
  values,
  refOptions,
  action,
  submitLabel,
  extra,
  top,
}: {
  fields: Field[];
  values: Record<string, unknown>;
  refOptions: Record<string, Option[]>;
  action: (state: SaveState, fd: FormData) => Promise<SaveState>;
  submitLabel: string;
  extra?: React.ReactNode; // more inputs for one section, shown above the Save button
  top?: React.ReactNode; // shown first, e.g. the receipt scanner
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  // When the form has both, the Job list only shows the chosen customer's jobs.
  const [customer, setCustomer] = useState(String(values.customer_id ?? ""));
  const linked = fields.some((f) => f.name === "customer_id" && f.type === "ref");

  return (
    <form action={formAction} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {top}
      {fields.filter((f) => !f.formHidden).map((f) => {
        const value = values[f.name];
        const def = value === null || value === undefined ? "" : String(value);
        const wide = f.type === "textarea";
        const jobFilter = linked && f.name === "job_id" && customer;
        const all = refOptions[f.name] ?? [];
        const refs = jobFilter ? all.filter((o) => o.customer === customer) : all;
        const options = f.type === "ref" ? [{ value: "", label: jobFilter && refs.length === 0 ? "No jobs for this customer" : "—" }, ...refs] : f.options;
        const shownDef = jobFilter && !refs.some((o) => o.value === def) ? "" : def;
        return (
          <div key={f.name} className={wide ? "sm:col-span-2" : ""}>
            <label htmlFor={f.name} className="block text-sm font-medium text-slate-700">
              {f.label}
              {f.required && <span className="text-red-600"> *</span>}
            </label>
            {f.type === "textarea" ? (
              <textarea id={f.name} name={f.name} defaultValue={def} rows={3} maxLength={5000} className={input} />
            ) : options ? (
              <select
                key={f.name === "job_id" ? customer : undefined}
                id={f.name}
                name={f.name}
                defaultValue={shownDef}
                required={f.required}
                onChange={linked && f.name === "customer_id" ? (e) => setCustomer(e.target.value) : undefined}
                className={input}
              >
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id={f.name}
                name={f.name}
                defaultValue={def}
                required={f.required}
                maxLength={200}
                inputMode={f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined}
                type={f.type === "money" || f.type === "number" ? "text" : f.type}
                className={input}
              />
            )}
            {f.hint && <p className="mt-1 text-xs text-slate-500">{f.hint}</p>}
          </div>
        );
      })}
      {extra && <div className="sm:col-span-2">{extra}</div>}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">
          {pending ? "Saving…" : submitLabel}
        </button>
        {state?.error && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-600/20">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}

export function DeleteButton({ action, what }: { action: () => Promise<{ error?: string } | undefined>; what: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <details className="text-sm">
      <summary className="inline-flex cursor-pointer list-none items-center rounded-lg border border-red-300 px-3 py-2 font-medium text-red-600 hover:bg-red-50">Delete this {what}</summary>
      <form action={formAction} className="mt-2 flex items-center gap-3">
        <span className="text-slate-600">This can&apos;t be undone.</span>
        <button disabled={pending} className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white hover:bg-red-500 disabled:opacity-60">
          {pending ? "Deleting…" : "Yes, delete it"}
        </button>
        {state?.error && <span className="text-red-600">{state.error}</span>}
      </form>
    </details>
  );
}
