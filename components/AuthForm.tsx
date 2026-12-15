"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/auth/actions";

type Field = { name: string; label: React.ReactNode; type?: string; autoComplete?: string; hint?: string; required?: boolean };

export function AuthForm({
  action,
  fields,
  submitLabel,
}: {
  action: (state: FormState, fd: FormData) => Promise<FormState>;
  fields: Field[];
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);

  if (state?.message) {
    return <p role="status" className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800 ring-1 ring-emerald-600/20">{state.message}</p>;
  }

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {fields.map((f) => f.type === "checkbox" ? (
        <label key={f.name} className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name={f.name} className="mt-0.5 h-4 w-4 rounded border-slate-300" />
          <span>{f.label}{f.hint && <span className="block text-xs text-slate-500">{f.hint}</span>}</span>
        </label>
      ) : (
        <div key={f.name}>
          <label htmlFor={f.name} className="block text-sm font-medium text-slate-700">
            {f.label}
          </label>
          <input
            id={f.name}
            name={f.name}
            type={f.type ?? "text"}
            autoComplete={f.autoComplete}
            required={f.required ?? true}
            defaultValue={f.type === "password" ? undefined : state?.values?.[f.name]}
            aria-describedby={f.hint ? `${f.name}-hint` : undefined}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
          />
          {f.hint && (
            <p id={`${f.name}-hint`} className="mt-1 text-xs text-slate-500">
              {f.hint}
            </p>
          )}
        </div>
      ))}
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-600/20">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="w-full rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60"
      >
        {pending ? "Please wait…" : submitLabel}
      </button>
    </form>
  );
}
