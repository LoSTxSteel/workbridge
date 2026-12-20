"use client";

import { useActionState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";

type State = { ok?: string; error?: string } | undefined;
type Action = (prev: State, fd: FormData) => Promise<State>;

import { field } from "./styles";
const TONE = { danger: "bg-red-600 hover:bg-red-500 text-white", primary: "bg-brand-600 hover:bg-brand-500 text-white" };

/**
 * A button that opens a modal: what will happen, any fields (e.g. a reason), then Confirm.
 * The server action does the real checks; this only makes sure nothing important happens by accident.
 */
export function ConfirmAction({ label, title, children, confirm, action, tone = "primary", trigger = "secondary", reason }: {
  label: string; title: string; children: React.ReactNode; confirm: string; action: Action;
  tone?: keyof typeof TONE; trigger?: "secondary" | "menu" | "primary"; reason?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, run] = useActionState<State, FormData>(action, undefined);
  useEffect(() => { if (state?.ok) ref.current?.close(); }, [state]);
  const btn = trigger === "menu" ? "block w-full rounded-md px-3 py-2 text-left text-sm text-slate-700 hover:bg-slate-100"
    : trigger === "primary" ? "rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-500"
    : "rounded-md border border-slate-300 bg-card px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50";
  return (
    <>
      <button type="button" className={btn} onClick={() => ref.current?.showModal()}>{label}</button>
      {state?.ok && <p role="status" className="mt-2 rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.ok}</p>}
      <dialog ref={ref} className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-card p-0 text-left shadow-2xl backdrop:bg-slate-900/40 backdrop:backdrop-blur-[1px]">
        <form action={run} className="space-y-4 p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
          </div>
          <div className="space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
          {reason !== undefined && (
            <label className="block text-sm font-medium text-slate-700">
              Reason <span className="font-normal text-slate-500">(saved in the firm&apos;s log)</span>
              <input name="reason" required minLength={3} maxLength={300} placeholder={reason} className={field} />
            </label>
          )}
          {state?.error && <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button type="button" onClick={() => ref.current?.close()} className="rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Cancel</button>
            <SubmitButton className={`rounded-md px-4 py-2 text-sm font-semibold ${TONE[tone]}`}>{confirm}</SubmitButton>
          </div>
        </form>
      </dialog>
    </>
  );
}

/** A plain form with its result shown underneath (for notes and edits that don't need a confirm step). */
export function InlineForm({ action, children, submit, className = "" }: { action: Action; children: React.ReactNode; submit: string; className?: string }) {
  const [state, run] = useActionState<State, FormData>(action, undefined);
  return (
    <form action={run} key={state?.ok} className={`space-y-3 ${className}`}>
      {children}
      <div className="flex items-center gap-3">
        <SubmitButton className="rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">{submit}</SubmitButton>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}
