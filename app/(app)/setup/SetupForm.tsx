"use client";

import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { completeSetup, type SetupState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 disabled:opacity-50 sm:text-sm";
const label = "block text-sm font-medium text-slate-700";

export function SetupForm({ v }: { v: Record<string, string> }) {
  const [state, action] = useActionState<SetupState, FormData>(completeSetup, undefined);
  const [noCompany, setNoCompany] = useState(false);
  const [noVat, setNoVat] = useState(false);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className={label}>Business email<input name="email" type="email" required defaultValue={v.email} className={field} /></label>
      <label className={label}>Telephone<input name="phone" type="tel" required defaultValue={v.phone} placeholder="0113 496 0000" className={field} /></label>
      <label className={`${label} sm:col-span-2`}>Business address, including postcode<textarea name="address" rows={3} required defaultValue={v.address} className={field} /></label>
      <div>
        <label className={label}>Company number<input name="company_number" disabled={noCompany} defaultValue={v.company_number} placeholder="01234567" className={field} /></label>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="no_company" checked={noCompany} onChange={(e) => setNoCompany(e.target.checked)} /> No company number (sole trader or partnership)</label>
      </div>
      <div>
        <label className={label}>VAT number<input name="vat_number" disabled={noVat} defaultValue={v.vat_number} placeholder="GB123456789" className={field} /></label>
        <label className="mt-2 flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="no_vat" checked={noVat} onChange={(e) => setNoVat(e.target.checked)} /> Not VAT registered</label>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <SubmitButton className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Save and continue</SubmitButton>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      </div>
    </form>
  );
}
