"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { parseRetention, totals, VAT_RATES } from "@/lib/money";
import { RetentionLaw } from "@/components/RetentionLaw";
import { formatPence } from "@/lib/dates";
import type { DocState } from "./actions";

type Opt = { value: string; label: string; customer?: string | null };
type Row = { description: string; quantity: string; unit_price: string; vat_rate: number; is_labour?: boolean };
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const blank: Row = { description: "", quantity: "1", unit_price: "", vat_rate: 20, is_labour: false };
const section = "rounded-lg border border-slate-200 bg-card p-4 sm:p-5";
const heading = "text-sm font-semibold text-slate-900";

export function DocumentForm({
  action,
  kind,
  customers,
  jobs,
  initial,
  submitLabel,
}: {
  action: (s: DocState, fd: FormData) => Promise<DocState>;
  kind: "quote" | "invoice" | "credit_note";
  customers: Opt[];
  jobs: Opt[];
  initial: { customer_id?: string; job_id?: string; issue_date: string; due_date?: string; notes?: string; po_number?: string; reverse_charge?: boolean; cis_rate?: number | null; retention_rate?: number | null; lines: Row[] };
  submitLabel: string;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [rows, setRows] = useState<Row[]>(initial.lines.length ? initial.lines : [blank]);
  const [rc, setRc] = useState(initial.reverse_charge ?? false);
  const [cis, setCis] = useState(initial.cis_rate == null ? "" : String(initial.cis_rate));
  const [ret, setRet] = useState(initial.retention_rate == null ? "" : String(initial.retention_rate));
  const [customer, setCustomer] = useState(initial.customer_id ?? "");
  const customerJobs = customer ? jobs.filter((j) => j.customer === customer) : jobs; // only the chosen customer's jobs
  const set = (i: number, patch: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const num = (s: string) => Number(s.replace(/[£,\s]/g, "")) || 0;
  const credit = kind === "credit_note"; // customer, job and CIS come from the invoice and can't change
  const onCis = kind !== "quote" && cis !== "";
  const retRate = kind !== "quote" ? parseRetention(ret) : null;
  const t = totals(rows.map((r) => ({ description: r.description, quantity: num(r.quantity), unit_price: num(r.unit_price), vat_rate: r.vat_rate, is_labour: onCis && !!r.is_labour })), rc, onCis ? Number(cis) : null, retRate);
  const noLabour = onCis && Number(cis) > 0 && t.labour === 0;

  return (
    <form action={formAction} className="space-y-5">
      <section className={section}>
        <h2 className={heading}>Details</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {credit ? (
            <label className="block text-sm font-medium text-slate-700">
              Credit note date <span className="text-red-600">*</span>
              <input type="date" name="issue_date" required defaultValue={initial.issue_date} className={field} />
              <span className="mt-1 block text-xs font-normal text-slate-500">Lines are copied from the invoice. Change the amounts or delete lines so only what you&apos;re crediting is left.</span>
            </label>
          ) : (<>
          <label className="block text-sm font-medium text-slate-700">
            Customer <span className="text-red-600">*</span>
            <select name="customer_id" required value={customer} onChange={(e) => setCustomer(e.target.value)} className={field}>
              <option value="" disabled>Choose a customer…</option>
              {customers.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Job (optional)
            <select key={customer} name="job_id" defaultValue={customerJobs.some((j) => j.value === initial.job_id) ? initial.job_id : ""} className={field}>
              <option value="">{customer && customerJobs.length === 0 ? "No jobs for this customer" : "None"}</option>
              {customerJobs.map((j) => <option key={j.value} value={j.value}>{j.label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {kind === "quote" ? "Quote date" : "Invoice date"} <span className="text-red-600">*</span>
            <input type="date" name="issue_date" required defaultValue={initial.issue_date} className={field} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {kind === "quote" ? "Valid until" : "Payment due"}
            <input type="date" name="due_date" defaultValue={initial.due_date ?? ""} className={field} />
          </label>
          </>)}
        </div>
      </section>

      {kind === "invoice" && (
        <section className={section}>
          <h2 className={heading}>Construction Industry Scheme (CIS) and VAT</h2>
          <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              CIS deduction
              <select name="cis_rate" value={cis} onChange={(e) => setCis(e.target.value)} className={field}>
                <option value="">Not a CIS invoice</option>
                <option value="20">20%: I&apos;m registered for CIS</option>
                <option value="30">30%: I&apos;m not registered for CIS</option>
                <option value="0">0%: I have gross payment status</option>
              </select>
              <span className="mt-1 block text-xs font-normal text-slate-500">Use this when you&apos;re a subcontractor invoicing a CIS contractor. The deduction is taken from labour only, never materials or VAT. Tick the labour lines below.</span>
            </label>
            <label className="flex gap-3 rounded-lg border border-slate-200 p-3 text-sm sm:self-start">
              <input type="checkbox" name="reverse_charge" checked={rc} onChange={(e) => setRc(e.target.checked)} className="mt-0.5 h-4 w-4" />
              <span>
                <span className="font-medium text-slate-900">Domestic reverse charge for VAT</span>
                <span className="mt-0.5 block text-xs text-slate-600">
                  Applies when you&apos;re VAT registered, the work is under CIS, and your customer is VAT registered and not the end user (for example, not a homeowner).
                  The VAT is shown but not added to the total, because your customer pays it to HMRC.
                </span>
              </span>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Retention kept back by the customer (%)
              <input name="retention_rate" value={ret} onChange={(e) => setRet(e.target.value)} inputMode="decimal" placeholder="e.g. 5, or leave empty" className={field} />
              <span className="mt-1 block text-xs font-normal text-slate-500">Taken from the value before VAT and shown on the invoice. Set the dates it&apos;s due back on the job page.</span>
              {ret !== "" && retRate === null && <span role="alert" className="mt-1 block text-xs text-red-600">Enter a % above 0 and up to 20.</span>}
            </label>
            <div className="sm:self-center"><RetentionLaw /></div>
          </div>
        </section>
      )}

      <section className={section}>
        <h2 className={heading}>Line items</h2>
        <div className="mt-3 hidden grid-cols-12 gap-2 border-b border-slate-200 pb-2 text-xs font-medium text-slate-500 sm:grid">
          <span className={onCis ? "col-span-5" : "col-span-6"}>Description</span>
          {onCis && <span className="col-span-1 text-center">Labour</span>}
          <span className="col-span-1">Qty</span>
          <span className="col-span-2">Unit price (£)</span>
          <span className="col-span-1">VAT</span>
          <span className="col-span-1 text-right">Amount</span>
        </div>
        <div className="mt-2 space-y-3 sm:space-y-2">
          {rows.map((r, i) => (
            <div key={i} className="grid grid-cols-6 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-12 sm:items-center sm:border-0 sm:p-0">
              <label className={`col-span-6 text-xs text-slate-500 ${onCis ? "sm:col-span-5" : "sm:col-span-6"}`}>
                <span className="sm:sr-only">Description</span>
                <input value={r.description} onChange={(e) => set(i, { description: e.target.value })} maxLength={500} required placeholder={onCis ? "e.g. Labour: 3 days, 2 groundworkers" : "e.g. Excavate and lay sub-base"} className={`${field} sm:mt-0`} />
              </label>
              {onCis && (
                <label className="col-span-6 flex items-center gap-2 text-sm text-slate-700 sm:col-span-1 sm:justify-center">
                  <input type="checkbox" checked={!!r.is_labour} onChange={(e) => set(i, { is_labour: e.target.checked })} aria-label={`Line ${i + 1} is labour`} className="h-4 w-4" />
                  <span className="sm:sr-only">Labour (CIS is deducted from this line)</span>
                </label>
              )}
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">
                <span className="sm:sr-only">Qty</span>
                <input value={r.quantity} onChange={(e) => set(i, { quantity: e.target.value })} inputMode="decimal" required className={`${field} sm:mt-0`} />
              </label>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-2">
                <span className="sm:sr-only">Unit price (£)</span>
                <input value={r.unit_price} onChange={(e) => set(i, { unit_price: e.target.value })} inputMode="decimal" required className={`${field} sm:mt-0`} />
              </label>
              <label className="col-span-2 text-xs text-slate-500 sm:col-span-1">
                <span className="sm:sr-only">VAT</span>
                <select value={r.vat_rate} onChange={(e) => set(i, { vat_rate: Number(e.target.value) })} className={`${field} sm:mt-0`}>
                  {VAT_RATES.map((v) => <option key={v} value={v}>{v}%</option>)}
                </select>
              </label>
              <p className="col-span-5 self-center text-right text-sm font-medium text-slate-900 sm:col-span-1">{formatPence(num(r.quantity) * num(r.unit_price))}</p>
              <button type="button" onClick={() => setRows(rows.length > 1 ? rows.filter((_, j) => j !== i) : [blank])} aria-label={`Remove line ${i + 1}`} className="col-span-1 justify-self-end rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-red-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <button type="button" onClick={() => setRows([...rows, blank])} className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-500">
          <Plus className="h-4 w-4" aria-hidden /> Add line
        </button>
        <input type="hidden" name="lines" value={JSON.stringify(rows.map((r) => ({ ...r, is_labour: onCis && !!r.is_labour })))} />

        <dl className="ml-auto mt-5 max-w-sm space-y-1.5 border-t border-slate-200 pt-4 text-sm">
          <div className="flex justify-between text-slate-600"><dt>Subtotal (before VAT)</dt><dd>{formatPence(t.net)}</dd></div>
          {t.vatByRate.map((v) => (
            <div key={v.rate} className="flex justify-between text-slate-600"><dt>VAT at {v.rate}%{rc ? " (reverse charge)" : ""}</dt><dd>{formatPence(v.amount)}</dd></div>
          ))}
          <div className="flex justify-between font-semibold text-slate-900"><dt>Total</dt><dd>{formatPence(t.total)}</dd></div>
          {onCis && <div className="flex justify-between text-slate-600"><dt>CIS deduction ({cis}% of {formatPence(t.labour)} labour)</dt><dd>−{formatPence(t.cisDeduction)}</dd></div>}
          {retRate !== null && <div className="flex justify-between text-slate-600"><dt>Retention ({retRate}% of {formatPence(t.net)})</dt><dd>−{formatPence(t.retention)}</dd></div>}
          {(onCis || retRate !== null) && <div className="flex justify-between border-t border-slate-200 pt-1.5 text-base font-semibold text-slate-900"><dt>Amount due</dt><dd>{formatPence(t.amountDue)}</dd></div>}
        </dl>
        {noLabour && <p role="alert" className="mt-2 text-right text-xs text-amber-700">No lines are ticked as labour, so nothing will be deducted.</p>}
      </section>

      <section className={section}>
        <label className="mb-4 block text-sm font-semibold text-slate-900">
          Customer PO / order number <span className="font-normal text-slate-500">(optional)</span>
          <input name="po_number" defaultValue={initial.po_number ?? ""} maxLength={50} placeholder="e.g. PO-88213" className={field} />
        </label>
        <label className="block text-sm font-semibold text-slate-900">
          Notes shown on the {credit ? "credit note" : kind}
          <textarea name="notes" defaultValue={initial.notes ?? ""} rows={2} maxLength={2000} placeholder="e.g. Payment terms, bank details or a thank you." className={field} />
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Saving…" : submitLabel}</button>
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
      <button disabled={pending} className="rounded-md bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60">{pending ? "Saving…" : "Record payment"}</button>
      {state?.error && <p role="alert" className="text-sm text-red-600 sm:col-span-4">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-600 sm:col-span-4">{state.ok}</p>}
    </form>
  );
}

