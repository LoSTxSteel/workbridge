"use client";

import { useActionState } from "react";
import { removeLogo, saveBusiness, uploadLogo } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";

export function BusinessForm({ values }: { values: Record<string, string | number | null> }) {
  const [state, formAction, pending] = useActionState(saveBusiness, undefined);
  const v = (k: string) => (values[k] ?? "") as string | number;
  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      <div className="block text-sm font-medium text-slate-700">Business name
        <p className="mt-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-base text-slate-900 sm:text-sm">{v("name")}</p>
        <span className="mt-1 block text-xs font-normal text-slate-500">To change it, email <a href="mailto:support@worksbridge.co.uk" className="font-medium text-brand-600">support@worksbridge.co.uk</a>.</span>
      </div>
      <label className="block text-sm font-medium text-slate-700">Email<input name="email" type="email" defaultValue={v("email")} maxLength={200} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Telephone<input name="phone" defaultValue={v("phone")} maxLength={50} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Invoice payment terms (days)<input name="payment_terms_days" type="number" min={0} max={365} defaultValue={v("payment_terms_days")} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">VAT number<input name="vat_number" defaultValue={v("vat_number")} maxLength={30} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Company number<input name="company_number" defaultValue={v("company_number")} maxLength={30} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">Address<textarea name="address" rows={3} defaultValue={v("address")} maxLength={500} className={field} /></label>
      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
        Bank details for invoices
        <textarea name="bank_details" rows={2} defaultValue={v("bank_details")} maxLength={500} placeholder="Bank name · Sort code · Account number" className={field} />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Saving…" : "Save"}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  );
}

export function LogoForm({ logoUrl }: { logoUrl: string | null }) {
  const [state, formAction, pending] = useActionState(uploadLogo, undefined);
  return (
    <div className="space-y-4">
      {logoUrl ? (
        <div className="flex flex-wrap items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt="Your current logo" className="max-h-16 max-w-48 rounded border border-slate-200 bg-white object-contain p-2" />
          <form action={removeLogo}>
            <button className="text-sm font-medium text-red-600 hover:text-red-700">Remove logo</button>
          </form>
        </div>
      ) : (
        <p className="text-sm text-slate-600">No logo yet. Your business name is shown instead.</p>
      )}
      <form action={formAction} className="flex flex-wrap items-end gap-3">
        <label className="block text-sm font-medium text-slate-700">
          {logoUrl ? "Replace logo" : "Upload a logo"} <span className="font-normal text-slate-500">(PNG or JPG, up to 1 MB; a wide logo on a white or clear background works best)</span>
          <input type="file" name="logo" accept="image/png,image/jpeg" required className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600" />
        </label>
        <button disabled={pending} className="rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Uploading…" : "Upload"}</button>
      </form>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
    </div>
  );
}
