"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { adminAddDays, adminUpdateBusiness, type AdminEditState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900";
type B = { id: string; name: string; email: string | null; phone: string | null; address: string | null; company_number: string | null; vat_number: string | null; trial_ends_at: string | null; billing_status: string };

export function EditBusiness({ b }: { b: B }) {
  const [state, action] = useActionState<AdminEditState, FormData>(adminUpdateBusiness.bind(null, b.id), undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm font-medium text-slate-700">Business name<input name="name" required maxLength={120} defaultValue={b.name} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Email<input name="email" type="email" maxLength={200} defaultValue={b.email ?? ""} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Telephone<input name="phone" maxLength={50} defaultValue={b.phone ?? ""} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Company number<input name="company_number" maxLength={30} defaultValue={b.company_number ?? ""} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">VAT number<input name="vat_number" maxLength={30} defaultValue={b.vat_number ?? ""} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">
        Free trial ends
        <input name="trial_ends" type="date" defaultValue={b.trial_ends_at?.slice(0, 10) ?? ""} className={field} />
        <span className="mt-1 block text-xs font-normal text-slate-500">{b.billing_status === "trialing" ? "Move it later to give them more time." : "Only matters while they're on a trial."}</span>
      </label>
      <label className="text-sm font-medium text-slate-700 sm:col-span-2">Address<textarea name="address" rows={2} maxLength={500} defaultValue={b.address ?? ""} className={field} /></label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Save changes</SubmitButton>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  );
}

/** Quick "+ days" for trials and paying subscriptions. */
export function AddDays({ id, paying }: { id: string; paying: boolean }) {
  const [state, action] = useActionState<AdminEditState, FormData>(adminAddDays.bind(null, id), undefined);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <label className="text-sm font-medium text-slate-700">
        Add free days
        <input name="days" type="number" min={1} max={365} defaultValue={7} className="mt-1 block w-24 rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900" />
      </label>
      {[7, 14, 30].map((d) => (
        <button key={d} name="days" value={d} className="rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">+{d}</button>
      ))}
      <SubmitButton className="rounded-full bg-emerald-600 px-3 py-2 text-sm font-semibold text-white hover:bg-emerald-500">Add</SubmitButton>
      <p className="w-full text-xs text-slate-500">{paying ? "They're paying: this moves their next payment date back, so these days are free." : "Extends their free access from today, or from their current end date if that's later."}</p>
      {state?.error && <p role="alert" className="w-full text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="w-full text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
