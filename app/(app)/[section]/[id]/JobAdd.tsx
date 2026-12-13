"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import type { LoginState } from "./actions";

/** One "Add to this job" form. Shows the save result under the button; the form clears after a save. */
export function JobAddForm({ action, submitLabel, children }: { action: (s: LoginState, fd: FormData) => Promise<LoginState>; submitLabel: string; children: React.ReactNode }) {
  const [state, formAction] = useActionState<LoginState, FormData>(action, undefined);
  return (
    <form action={formAction} className="grid gap-3 pt-3 sm:grid-cols-2">
      {children}
      <div className="sm:col-span-2">
        <SubmitButton className="inline-flex items-center gap-1 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">{submitLabel}</SubmitButton>
        {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-2 text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
