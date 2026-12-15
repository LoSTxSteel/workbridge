"use client";
import { useActionState, useState } from "react";
import { Eye, Lock } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { revealAllBank, type AllBankState } from "../pay/actions";

/** One code shows everyone's sort code and account number, so you can pay them. Hidden again on Hide or when you leave the page. */
export function RevealAll({ names }: { names: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<AllBankState, FormData>(revealAllBank, undefined);
  const btn = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold";
  if (open && state?.rows) {
    const rows = [...state.rows].sort((a, b) => (names[a.employee_id] ?? "").localeCompare(names[b.employee_id] ?? ""));
    return (
      <div className="space-y-3">
        {rows.length === 0 ? <p className="text-sm text-slate-500">Nobody has bank details saved yet. Add them on each person&apos;s page.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="py-2 font-medium">Worker</th><th className="py-2 font-medium">Name on account</th><th className="py-2 font-medium">Sort code</th><th className="py-2 font-medium">Account number</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.employee_id}>
                    <td className="py-2 font-medium text-slate-900">{names[r.employee_id] ?? "—"}</td>
                    <td className="py-2 text-slate-700">{r.account_name}</td>
                    <td className="py-2 font-mono">{r.sort_code.replace(/(\d\d)(\d\d)(\d\d)/, "$1-$2-$3")}</td>
                    <td className="py-2 font-mono">{r.account_number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <button onClick={() => setOpen(false)} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}><Lock className="h-4 w-4" aria-hidden />Hide</button>
      </div>
    );
  }
  return open ? (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        6-digit code from your authenticator app
        <input name="code" inputMode="numeric" autoComplete="one-time-code" required className="mt-1 block max-w-[10rem] rounded-lg border border-slate-300 bg-card px-3 py-2 tracking-widest text-slate-900" />
        <span className="mt-1 block text-xs font-normal text-slate-500">Each worker will see that you viewed their details.</span>
      </label>
      <SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Show bank details</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
    </form>
  ) : (
    <button onClick={() => setOpen(true)} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}><Eye className="h-4 w-4" aria-hidden />Show everyone&apos;s bank details</button>
  );
}
