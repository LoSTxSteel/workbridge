"use client";

import { useActionState } from "react";
import { PASSWORD_HINT } from "@/lib/password";
import { changePassword, deleteBusiness, type AccountState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const Msg = ({ s }: { s: AccountState }) =>
  s?.error ? <p role="alert" className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p role="status" className="text-sm text-emerald-600">{s.ok}</p> : null;

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm font-medium text-slate-700">New password<input name="password" type="password" autoComplete="new-password" minLength={10} required className={field} /></label>
      <label className="block text-sm font-medium text-slate-700">Type it again<input name="confirm" type="password" autoComplete="new-password" required className={field} /></label>
      <p className="text-xs text-slate-500 sm:col-span-2">{PASSWORD_HINT}</p>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Saving…" : "Change password"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}

export function DeleteBusinessForm({ name }: { name: string }) {
  const [state, action, pending] = useActionState(deleteBusiness, undefined);
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-slate-600">
        This permanently deletes <strong className="text-slate-900">{name}</strong> and everything in it: jobs, customers, employees, finances, quotes, invoices and reminders. It can&apos;t be undone. Download your data first.
      </p>
      <label className="block text-sm font-medium text-slate-700">
        Type the business name to confirm
        <input name="confirm_name" autoComplete="off" required className={field} placeholder={name} />
      </label>
      <div className="flex items-center gap-3">
        <button disabled={pending} className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60">{pending ? "Deleting…" : "Delete business permanently"}</button>
        <Msg s={state} />
      </div>
    </form>
  );
}
