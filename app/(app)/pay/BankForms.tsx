"use client";
import { useActionState, useState } from "react";
import { Eye, Lock, Pencil, Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { addPayRecord, removeBank, revealBank, saveBank, type BankState, type PayState } from "./actions";

const input = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900";
const label = "block text-sm font-medium text-slate-700";
const btn = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold";

function CodeField() {
  return (
    <label className={label}>
      6-digit code from your authenticator app
      <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required className={`${input} max-w-[10rem] tracking-widest`} />
      <span className="mt-1 block text-xs font-normal text-slate-500">Needed every time, even on a remembered device. This is logged.</span>
    </label>
  );
}

/** Masked bank details, with Show / Change / Remove. Each needs a fresh 2FA code. */
export function BankBox({ employeeId, summary, canChange }: { employeeId: string; summary: { account_name: string; sort_last2: string; last4: string } | null; canChange: boolean }) {
  const [mode, setMode] = useState<"" | "show" | "edit" | "remove">("");
  const [shown, reveal] = useActionState<BankState, FormData>(revealBank.bind(null, employeeId), undefined);
  const [saved, save] = useActionState<BankState, FormData>(saveBank.bind(null, employeeId), undefined);
  const [removed, remove] = useActionState<BankState, FormData>(removeBank.bind(null, employeeId), undefined);
  const full = mode === "show" ? shown?.shown : undefined;

  return (
    <div className="space-y-4 text-sm">
      {summary ? (
        <dl className="grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-4">
          <div><dt className="text-xs text-slate-500">Name on account</dt><dd className="font-medium text-slate-900">{full?.account_name ?? summary.account_name}</dd></div>
          <div><dt className="text-xs text-slate-500">Sort code</dt><dd className="font-mono text-slate-900">{full ? full.sort_code.replace(/(\d\d)(\d\d)(\d\d)/, "$1-$2-$3") : `••-••-${summary.sort_last2}`}</dd></div>
          <div><dt className="text-xs text-slate-500">Account number</dt><dd className="font-mono text-slate-900">{full?.account_number ?? `••••${summary.last4}`}</dd></div>
        </dl>
      ) : (
        <p className="text-slate-500">No bank details saved.</p>
      )}

      <div className="flex flex-wrap gap-2">
        {summary && !full && <button onClick={() => setMode(mode === "show" ? "" : "show")} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}><Eye className="h-4 w-4" aria-hidden />Show in full</button>}
        {full && <button onClick={() => setMode("")} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}><Lock className="h-4 w-4" aria-hidden />Hide</button>}
        {canChange && <button onClick={() => setMode(mode === "edit" ? "" : "edit")} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}><Pencil className="h-4 w-4" aria-hidden />{summary ? "Change" : "Add bank details"}</button>}
        {canChange && summary && <button onClick={() => setMode(mode === "remove" ? "" : "remove")} className={`${btn} text-red-700 hover:bg-red-50`}><Trash2 className="h-4 w-4" aria-hidden />Remove</button>}
      </div>

      {mode === "show" && !full && (
        <form action={reveal} className="space-y-3 rounded-xl border border-slate-200 p-4">
          <CodeField />
          <SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Show bank details</SubmitButton>
          {shown?.error && <p role="alert" className="text-red-600">{shown.error}</p>}
        </form>
      )}
      {mode === "edit" && (
        <form action={save} className="grid gap-3 rounded-xl border border-slate-200 p-4 sm:grid-cols-3">
          <label className={`${label} sm:col-span-3`}>Name on the account<input name="account_name" required maxLength={70} autoComplete="off" className={input} /></label>
          <label className={label}>Sort code<input name="sort" required inputMode="numeric" placeholder="12-34-56" autoComplete="off" className={input} /></label>
          <label className={label}>Account number<input name="number" required inputMode="numeric" placeholder="12345678" autoComplete="off" className={input} /></label>
          <div className="sm:col-span-3"><CodeField /></div>
          <p className="text-xs text-slate-500 sm:col-span-3">The worker gets an email whenever their bank details change, in case someone is trying to redirect their wages.</p>
          <div className="sm:col-span-3"><SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Save bank details</SubmitButton></div>
          {saved?.error && <p role="alert" className="text-red-600 sm:col-span-3">{saved.error}</p>}
          {saved?.ok && <p role="status" className="text-emerald-700 sm:col-span-3">{saved.ok}</p>}
        </form>
      )}
      {mode === "remove" && (
        <form action={remove} className="space-y-3 rounded-xl border border-red-200 p-4">
          <p className="text-slate-700">This deletes the bank details. It can&apos;t be undone.</p>
          <CodeField />
          <SubmitButton className={`${btn} bg-red-600 text-white hover:bg-red-500`}>Remove bank details</SubmitButton>
          {removed?.error && <p role="alert" className="text-red-600">{removed.error}</p>}
          {removed?.ok && <p role="status" className="text-emerald-700">{removed.ok}</p>}
        </form>
      )}
    </div>
  );
}

/** Staff record a payment to the worker. */
export function AddPayForm({ employeeId, today }: { employeeId: string; today: string }) {
  const [state, action] = useActionState<PayState, FormData>(addPayRecord.bind(null, employeeId), undefined);
  const m = (name: string, text: string, required = false) => (
    <label className={label}>{text}<input name={name} inputMode="decimal" required={required} placeholder="0.00" className={input} /></label>
  );
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-4">
      <label className={label}>Paid on<input type="date" name="paid_on" defaultValue={today} required className={input} /></label>
      <label className={label}>Pay period<input name="period" maxLength={50} placeholder="e.g. Week 37" className={input} /></label>
      {m("gross", "Gross pay (£)", true)}
      <label className={label}>Paid by
        <select name="method" className={input}>{["Bank transfer", "Cash", "Cheque", "Other"].map((x) => <option key={x}>{x}</option>)}</select>
      </label>
      {m("tax", "Tax (£)")}{m("ni", "National Insurance (£)")}{m("pension", "Pension (£)")}{m("other_deductions", "Other deductions (£)")}
      <label className={`${label} sm:col-span-4`}>Notes<input name="notes" maxLength={500} className={input} /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
        <SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Record payment</SubmitButton>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
