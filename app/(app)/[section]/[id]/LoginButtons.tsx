"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { inviteEmployee, resetEmployeeTwoFactor, type LoginState } from "./actions";

export function InviteButton({ employeeId, again }: { employeeId: string; again?: boolean }) {
  const [state, action] = useActionState<LoginState, FormData>(inviteEmployee.bind(null, employeeId), undefined);
  return (
    <form action={action} className="mt-3 space-y-2">
      <SubmitButton className="rounded-lg bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-500">{again ? "Send invite again" : "Send login invite"}</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}

export function ResetTwoFactorButton({ employeeId }: { employeeId: string }) {
  const [state, action] = useActionState<LoginState, FormData>(resetEmployeeTwoFactor.bind(null, employeeId), undefined);
  return (
    <form action={action} className="mt-3 space-y-2">
      <SubmitButton className="text-xs font-medium text-slate-500 underline hover:text-slate-700">Lost their phone? Reset their 2FA</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
