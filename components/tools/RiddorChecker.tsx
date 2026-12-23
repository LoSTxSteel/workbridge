"use client";

import { useState } from "react";
import { RIDDOR, riddorDue } from "@/lib/safety";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";
const ukDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

/** Free RIDDOR checker: is it reportable to the HSE, and by when. Same rules as the accident book in the app. */
export function RiddorChecker() {
  const [kind, setKind] = useState("specified");
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const due = day ? riddorDue(kind, day) : null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="not-prose grid gap-6 rounded-lg border border-slate-200 bg-slate-50 p-5 sm:p-6 md:grid-cols-2">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        <fieldset>
          <legend className="text-sm font-medium text-slate-700">What happened?</legend>
          <div className="mt-2 grid gap-2">
            {Object.entries(RIDDOR).filter(([k]) => k !== "unsure").map(([k, v]) => (
              <label key={k} className={`flex cursor-pointer items-start gap-3 rounded-lg border px-3 py-2 text-sm ${kind === k ? "border-brand-600 bg-card font-semibold text-slate-900" : "border-slate-200 bg-card text-slate-700"}`}>
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} className="mt-0.5" />{v.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="block text-sm font-medium text-slate-700">Date of the accident<input type="date" value={day} max={today} onChange={(e) => setDay(e.target.value)} className={field} /></label>
      </form>
      <div className="space-y-3">
        {due ? (
          <div className={`rounded-lg p-4 shadow-sm ${due < today ? "bg-red-50" : "bg-card"}`}>
            <p className="text-xs font-semibold uppercase text-slate-500">Report to the HSE by</p>
            <p className="mt-1 text-2xl font-extrabold text-slate-900">{ukDate(due)}</p>
            {due < today && <p className="mt-1 text-sm font-semibold text-red-700">That deadline has passed. Report it as soon as you can.</p>}
            <a href="https://www.hse.gov.uk/riddor/report.htm" target="_blank" rel="noopener" className="mt-3 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-brand-500">Report on the HSE website</a>
          </div>
        ) : (
          <div className="rounded-lg bg-card p-4 shadow-sm"><p className="text-lg font-bold text-slate-900">Not reportable under RIDDOR</p><p className="mt-1 text-sm text-slate-600">Still record it in your accident book. Near misses help stop the next accident.</p></div>
        )}
        <p className="text-xs text-slate-500">Deaths and specified injuries must also be reported straight away, not just by the deadline. If you&apos;re not sure, check the HSE&apos;s guidance or report it.</p>
      </div>
    </div>
  );
}
