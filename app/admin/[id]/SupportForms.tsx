"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { supportChangeEmail, supportResetTwoFactor, supportSendLoginEmail, supportSetStatus, type SupportState } from "./actions";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900";
const ghost = "rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50";
const Result = ({ s }: { s: SupportState }) => s?.error ? <p role="alert" className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p role="status" className="text-sm text-emerald-700">{s.ok}</p> : null;
const checkedBy = <label className="block text-xs font-medium text-slate-600">How did you check it&apos;s really them?<input name="reason" required minLength={10} maxLength={300} placeholder="e.g. Called the number on their account, confirmed company number" className={field} /></label>;

/** Login fixes for one person: each opens a small form, and every one is logged for the firm to see. */
export function LoginFixes({ bid, userId, confirmed, twoFactor, otherFirms }: { bid: string; userId: string; confirmed: boolean; twoFactor: boolean; otherFirms: number }) {
  const [sent, send] = useActionState<SupportState, FormData>(supportSendLoginEmail.bind(null, bid, userId), undefined);
  const [reset, doReset] = useActionState<SupportState, FormData>(supportResetTwoFactor.bind(null, bid, userId), undefined);
  const [moved, move] = useActionState<SupportState, FormData>(supportChangeEmail.bind(null, bid, userId), undefined);
  return (
    <div className="mt-2 space-y-2">
      <div className="flex flex-wrap gap-2">
        <form action={send}><SubmitButton className={ghost}>{confirmed ? "Send password reset" : "Re-send confirmation email"}</SubmitButton></form>
        {twoFactor && (
          <details className="group">
            <summary className={`${ghost} cursor-pointer list-none`}>Reset 2-step verification</summary>
            <form action={doReset} className="mt-2 w-80 max-w-full space-y-2 rounded-lg border border-slate-200 p-3">
              {checkedBy}
              <SubmitButton className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500">Remove their 2-step verification</SubmitButton>
            </form>
          </details>
        )}
        {otherFirms === 0 && (
          <details>
            <summary className={`${ghost} cursor-pointer list-none`}>Change login email</summary>
            <form action={move} className="mt-2 w-80 max-w-full space-y-2 rounded-lg border border-slate-200 p-3">
              <label className="block text-xs font-medium text-slate-600">New email<input name="email" type="email" required maxLength={200} className={field} /></label>
              {checkedBy}
              <SubmitButton className="rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-500">Change email</SubmitButton>
            </form>
          </details>
        )}
      </div>
      <Result s={sent} /><Result s={reset} /><Result s={moved} />
    </div>
  );
}

export function StatusForm({ bid, suspended }: { bid: string; suspended: boolean }) {
  const [state, action] = useActionState<SupportState, FormData>(supportSetStatus.bind(null, bid, !suspended), undefined);
  return (
    <form action={action} className="space-y-2">
      <label className="block text-sm font-medium text-slate-700">Reason (kept in their support log)
        <input name="reason" required minLength={3} maxLength={300} placeholder={suspended ? "e.g. Payment sorted on the phone" : "e.g. Unpaid for 30 days"} className={field} />
      </label>
      <SubmitButton className={`rounded-full px-4 py-2 text-sm font-semibold text-white ${suspended ? "bg-emerald-600 hover:bg-emerald-500" : "bg-red-600 hover:bg-red-500"}`}>
        {suspended ? "Reactivate this firm" : "Suspend this firm"}
      </SubmitButton>
      <Result s={state} />
    </form>
  );
}
