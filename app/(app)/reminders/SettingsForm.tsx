"use client";

import { useActionState } from "react";
import { saveReminderSettings } from "./actions";

export function SettingsForm({ days, overdue }: { days: number[]; overdue: boolean }) {
  const [state, formAction, pending] = useActionState(saveReminderSettings, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Remind us this many days before each due date
        <input name="days_before" defaultValue={days.join(", ")} className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm" />
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" name="notify_overdue" defaultChecked={overdue} className="h-4 w-4" /> Also remind us once a date has passed
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">{pending ? "Saving…" : "Save settings"}</button>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-600">{state.ok}</p>}
      </div>
    </form>
  );
}
