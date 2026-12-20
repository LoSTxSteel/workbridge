"use client";

import { useActionState, useState } from "react";
import { Download, Send } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { emailAccountantPack, type PackState } from "./actions";

const field = "rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";

/** Pick a month, then download the pack or email it straight to the accountant. */
export function AccountantPack({ defaultMonth, savedEmail }: { defaultMonth: string; savedEmail: string | null }) {
  const [month, setMonth] = useState(defaultMonth);
  const [state, action] = useActionState<PackState, FormData>(emailAccountantPack, undefined);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-slate-700">
          Month
          <input type="month" required value={month} onChange={(e) => setMonth(e.target.value)} className={`${field} mt-1 block`} />
        </label>
        <a href={`/reports/accountant?month=${month}`} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">
          <Download className="h-4 w-4" aria-hidden />Download accountant pack (Excel)
        </a>
      </div>
      <p className="text-xs text-slate-500">A summary with VAT return guide figures, then sales invoices, payments received, CIS deducted from you, supplier bills, expenses, CIS paid to subcontractors (the tax month ending on the 5th of the next month), staff pay, and who owes what.</p>
      <details className="rounded-lg border border-slate-200 p-4" open={!!savedEmail}>
        <summary className="cursor-pointer text-sm font-medium text-slate-800">Or email it straight to your accountant</summary>
        <form action={action} className="mt-3 flex flex-wrap items-end gap-3">
          <input type="hidden" name="month" value={month} />
          <label className="min-w-0 flex-1 text-sm font-medium text-slate-700">
            Your accountant&apos;s email
            <input type="email" name="email" required maxLength={200} defaultValue={savedEmail ?? ""} placeholder="accounts@example.co.uk" className={`${field} mt-1 block w-full`} />
          </label>
          <SubmitButton className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"><Send className="h-4 w-4" aria-hidden />Email it</SubmitButton>
        </form>
        {state?.error && <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.ok}</p>}
        <p className="mt-2 text-xs text-slate-500">We remember the address for next time. Their replies come to you.</p>
      </details>
    </div>
  );
}
