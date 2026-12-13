"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { uploadJobDocument, type LoginState } from "./actions";

/** One "Add to this job" form. Shows the save result under the button; the form clears after a save. */
export function JobAddForm({ action, submitLabel, children }: { action: (s: LoginState, fd: FormData) => Promise<LoginState>; submitLabel: string; children: React.ReactNode }) {
  const [state, formAction] = useActionState<LoginState, FormData>(action, undefined);
  return (
    <form action={formAction} className="grid gap-3 pt-3 sm:grid-cols-2 lg:grid-cols-1">
      {children}
      <div className="sm:col-span-2 lg:col-span-1">
        <SubmitButton className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 sm:w-auto lg:w-full">{submitLabel}</SubmitButton>
        {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-2 text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}

export function UploadDocument({ jobId }: { jobId: string }) {
  const [state, action] = useActionState<LoginState, FormData>(uploadJobDocument.bind(null, jobId), undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Add a document
        <input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.heic,.webp,.doc,.docx,.xls,.xlsx,.txt" className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600" />
        <span className="mt-1 block text-xs font-normal text-slate-500">PDF, photo, Word or Excel, up to 4 MB.</span>
      </label>
      <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Upload</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
