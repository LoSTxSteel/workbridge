"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { totals, VAT_RATES } from "@/lib/money";
import { formatPence } from "@/lib/dates";
import type { DocState } from "./actions";

type Opt = { value: string; label: string };
type Row = { description: string; quantity: string; unit_price: string; vat_rate: number };
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const blank: Row = { description: "", quantity: "1", unit_price: "", vat_rate: 20 };

export function DocumentForm({
  action,
  kind,
  customers,
  jobs,
  initial,
  submitLabel,
}: {
  action: (s: DocState, fd: FormData) => Promise<DocState>;
  kind: "quote" | "invoice";
  customers: Opt[];
  jobs: Opt[];
  initial: { customer_id?: string; job_id?: string; issue_date: string; due_date?: string; notes?: string; reverse_charge?: boolean; lines: Row[] };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [rows, setRows] = useState<Row[]>(initial.lines.length ? initial.lines : [blank]);
  const [rc, setRc] = useState(initial.reverse_charge ?? false);
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const num = (s: string) => Number(s.replace(/[£,\s]/g, "")) || 0;
  const t = totals(rows.map((r) => ({ description: r.description, quantity: num(r.quantity), unit_price: num(r.unit_price), vat_rate: r.vat_rate })), rc);

  return (
    <form action={formAction} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Customer <span className="text-red-600">*</span>
          <select name="customer_id" required defaultValue={initial.customer_id ?? ""} className={field}>
            <option value="" disabled>Choose a customer…</option>
            {customers.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Job (optional)
          <select name="job_id" defaultValue={initial.job_id ?? ""} className={field}>
            <option value="">—</option>
            {jobs.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Date <span className="text-red-600">*</span>
          <input type="date" name="issue_date" required defaultValue={initial.issue_date} className={field} />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          {kind === "quote" ? "Valid until" : "Payment due"}
          <input type="date" name="due_date" defaultValue={initial.due_date ?? ""} className={field} />
        </label>
      </div>

      <div>
        <p className="text-sm font-medium text-slate-700">Line items</p>
        <div className="mt-2 space-y-3">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-6 gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-12 sm:items-end sm:border-0 sm:p-0">
              <label className="col-span-6 text-xs text-slate-500 sm:col-span-6">
                Description
                <input value={r.description} onChange={(e) => set(i, { description: e.target.value })} maxLength={500} required className={field} />
              </label>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">
                Qty
                <input value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} inputMode="decimal" required className={field} />
              </label>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-2">
                Price (£)
                <input value={r.unit_price} onChange={(e) => set(i, { unit_price: e.target.value })} inputMode="decimal" required className={field} />
              </label>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">
                VAT
                <select value={r.vat_rate} onChange={(e) => set(i, { vat_rate: Number(e.target.value) })} className={field}>
                  {VAT_RATES.map((v) => <option key={v} value={v}>{v}%</option>)}
                </select>
              </label>
              <p className="col-span-5 self-center text-right text-sm font-medium text-slate-900 sm:col-span-1 sm:pb-3">{formatPence(num(r.quantity) * num(r.unit_price))}</p>
              <button type="button" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [blank])} aria-label={`Remove line ${i + 1}`} className="col-span-1 justify-self-end rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600 sm:mb-1">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setRows([...rows, blank])} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-500">
          <Plus className="h-4 w-4" aria-hidden /> Add line
        </button>
        <input type="hidden" name="lines" value={JSON.stringify(rows)} />
      </div>

      <dl className="ml-auto max-w-xs space-y-1 text-sm">
        <div className="flex justify-between text-slate-600"><dt>Subtotal</dt><dd>{formatPence(t.net)}</dd></div>
        {t.vatByRate.map((v) => (
          <div key={v.rate} className="flex justify-between text-slate-600"><dt>VAT at {v.rate}%{rc ? " (reverse charge)" : ""}</dt><dd>{formatPence(v.amount)}</dd></div>
        ))}
        <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold text-slate-900"><dt>Total</dt><dd>{formatPence(t.total)}</dd></div>
      </dl>

      <label className="flex gap-3 rounded-lg border border-slate-200 p-3 text-sm">
        <input type="checkbox" name="reverse_charge" checked={rc} onChange={(e) => setRc(e.target.checked)} className="mt-0.5 h-4 w-4" />
        <span>
          <span className="font-medium text-slate-900">Construction VAT reverse charge</span>
          <span className="block text-slate-600">
            Tick this when you&apos;re VAT registered, the work is under CIS, and your customer is a VAT-registered builder who sells the work on (not the end user, e.g. not a homeowner).
            The VAT is shown on the invoice but not added to the total: your customer pays it to HMRC instead.
          </span>
        </span>
      </label>

      <label className="block text-sm font-medium text-slate-700">
        Notes shown on the document
        <textarea name="notes" defaultValue={initial.notes ?? ""} rows={2} maxLength={2000} className={field} />
      </label>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Saving…" : submitLabel}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  );
}

export function PaymentForm({ action, balance }: { action: (s: DocState, fd: FormData) => Promise<DocState>; balance: number }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <label className="block text-sm font-medium text-slate-700">Amount (£)<input name="amount" defaultValue={balance.toFixed(2)} inputMode="decimal" className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Received on<input name="paid_on" type="date" defaultValue={iso} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Method<select name="method" className={field}><option>Bank transfer</option><option>Card</option><option>Cash</option><option>Cheque</option><option>Other</option></select></label>
      <button disabled={pending} className="rounded-full bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60">{pending ? "Saving…" : "Record payment"}</button>
      {state?.error && <p role="alert" className="text-sm text-red-600 sm:col-span-4">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-600 sm:col-span-4">{state.ok}</p>}
    </form>
  );
}

export function EmailForm({ action, to, kind }: { action: (s: DocState, fd: FormData) => Promise<DocState>; to: string; kind: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="grid gap-3">
      <label className="text-sm font-medium text-slate-700">
        Send to
        <input name="to" type="email" required defaultValue={to} placeholder="customer@example.co.uk" className={field} />
      </label>
      <label className="text-sm font-medium text-slate-700">
        Message <span className="font-normal text-slate-500">(optional)</span>
        <textarea name="message" rows={3} maxLength={2000} placeholder={`e.g. Hi Sam, here's the ${kind} for the driveway. Thanks.`} className={field} />
      </label>
      <div>
        <button disabled={pending} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Sending…" : `Email ${kind}`}</button>
        <p className="mt-2 text-xs text-slate-500">The PDF is attached. Replies go to your business email from Settings.</p>
      </div>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
