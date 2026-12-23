"use client";

import { useState } from "react";

type Q = { key: string; q: string; hint: string; stopOn: "yes" | "no"; result: string };
// In order: the first answer that rules the reverse charge out gives the result. Rules from HMRC's guidance.
const QUESTIONS: Q[] = [
  { key: "you", q: "Are you VAT registered?", hint: "If you're not, you don't charge VAT at all.", stopOn: "no", result: "Don't charge VAT. You're not VAT registered, so the reverse charge doesn't apply." },
  { key: "them", q: "Is your customer VAT registered?", hint: "Homeowners and most private customers aren't.", stopOn: "no", result: "Charge VAT as normal. The reverse charge only applies between VAT-registered businesses." },
  { key: "cis", q: "Is the payment reported under CIS?", hint: "Your customer is a CIS contractor and the work is construction work covered by CIS.", stopOn: "no", result: "Charge VAT as normal. The reverse charge only applies to work reported under CIS." },
  { key: "zero", q: "Is the work zero-rated for VAT?", hint: "For example, building a brand-new home.", stopOn: "yes", result: "Use the zero rate. The reverse charge only covers standard and reduced-rate work." },
  { key: "end", q: "Has your customer told you they're an end user or an intermediary?", hint: "For example, a developer or landlord using the work itself, rather than a contractor passing it on. They should tell you in writing.", stopOn: "yes", result: "Charge VAT as normal. The reverse charge doesn't apply to end users or intermediaries who have told you." },
];

/** Free checker: should this invoice use the VAT domestic reverse charge for construction? */
export function ReverseChargeChecker() {
  const [a, setA] = useState<Record<string, "yes" | "no">>({});
  const stop = QUESTIONS.find((q) => a[q.key] === q.stopOn);
  const shown = QUESTIONS.slice(0, stop ? QUESTIONS.indexOf(stop) + 1 : Math.min(QUESTIONS.length, Object.keys(a).length + 1));
  const done = !stop && QUESTIONS.every((q) => a[q.key]);
  return (
    <div className="not-prose space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-5 sm:p-6">
      {shown.map((q, i) => (
        <fieldset key={q.key} className="rounded-lg bg-card p-4 shadow-sm">
          <legend className="sr-only">{q.q}</legend>
          <p className="font-semibold text-slate-900">{i + 1}. {q.q}</p>
          <p className="mt-0.5 text-sm text-slate-600">{q.hint}</p>
          <div className="mt-3 flex gap-2">
            {(["yes", "no"] as const).map((v) => (
              <button key={v} type="button" aria-pressed={a[q.key] === v}
                onClick={() => setA(Object.fromEntries([...QUESTIONS.slice(0, i).map((p) => [p.key, a[p.key]]), [q.key, v]]))}
                className={`rounded-md px-5 py-2 text-sm font-semibold ${a[q.key] === v ? "bg-slate-900 text-white" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{v === "yes" ? "Yes" : "No"}</button>
            ))}
          </div>
        </fieldset>
      ))}
      {stop && <div className="rounded-lg border-2 border-slate-900 bg-card p-4"><p className="text-lg font-bold text-slate-900">{stop.result}</p></div>}
      {done && (
        <div className="rounded-lg border-2 border-brand-600 bg-mint p-4">
          <p className="text-lg font-bold text-slate-900">Use the domestic reverse charge.</p>
          <p className="mt-1 text-sm text-slate-700">Show the VAT on the invoice but don&apos;t add it to the total, and add the words: <strong>&quot;Reverse charge: customer to pay the VAT to HMRC&quot;</strong>. Your customer pays the VAT to HMRC instead of you.</p>
        </div>
      )}
      {Object.keys(a).length > 0 && <button type="button" onClick={() => setA({})} className="text-sm font-medium text-brand-600">Start again</button>}
    </div>
  );
}
