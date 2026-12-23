"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import type { EmailState } from "./emailActions";

/** "Email to customer": one address (the customer's by default) and an optional message. */
export function EmailForm({ action, defaultTo, label }: { action: (s: EmailState, fd: FormData) => Promise<EmailState>; defaultTo: string; label: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Send to
        <input type="email" name="to" required defaultValue={defaultTo} maxLength={254} placeholder="accounts@customer.co.uk" className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm" />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Message <span className="font-normal text-slate-400">(optional, a standard one is used if blank)</span>
        <textarea name="message" rows={2} maxLength={1500} className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm" />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60"><Mail className="h-4 w-4" aria-hidden />{pending ? "Sending…" : label}</button>
        <p aria-live="polite" className="text-sm">
          {state?.error && <span role="alert" className="text-red-600">{state.error}</span>}
          {state?.ok && <span className="text-emerald-700">{state.ok}</span>}
        </p>
      </div>
    </form>
  );
}
