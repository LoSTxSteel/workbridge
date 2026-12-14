"use client";

import { useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";

const COOKIE = "wb_trial_nudge";

/** Day-10 reminder to pick a plan. Optional: "Maybe later" hides it until tomorrow. */
export function TrialNudge({ daysLeft, initiallyHidden }: { daysLeft: number; initiallyHidden: boolean }) {
  const [open, setOpen] = useState(!initiallyHidden);
  if (!open) return null;
  const later = () => {
    document.cookie = `${COOKIE}=1; Max-Age=${60 * 60 * 20}; Path=/; SameSite=Lax; Secure`;
    setOpen(false);
  };
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="trial-nudge-title" className="fixed inset-x-3 bottom-24 z-40 mx-auto max-w-md rounded-3xl border border-slate-200 bg-card p-5 shadow-xl sm:bottom-6 sm:right-6 sm:left-auto sm:mx-0">
      <button onClick={later} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X className="h-4 w-4" /></button>
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-mint text-brand-600"><Sparkles className="h-5 w-5" aria-hidden /></span>
      <h2 id="trial-nudge-title" className="mt-3 text-lg font-bold text-slate-900">{daysLeft} day{daysLeft === 1 ? "" : "s"} left of your free trial</h2>
      <p className="mt-1 text-sm text-slate-600">Happy with Worksbridge? Pick a plan now so nothing stops when the trial ends. No contract, cancel any time. There&apos;s no need to decide today.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/billing" className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Choose a plan</Link>
        <button onClick={later} className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Maybe later</button>
      </div>
    </div>
  );
}
