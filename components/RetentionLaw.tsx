"use client";

import { useRef } from "react";
import { Scale, X } from "lucide-react";

// What's happening with the planned ban on construction retentions. Update this when the bill moves on.
const CHECKED = "December 2026";
const GOV = "https://www.gov.uk/government/consultations/late-payments-tackling-poor-payment-practices/outcome/late-payment-consultation-time-to-pay-up-government-response-web-version";

export function RetentionLaw() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()}
        className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-sm font-semibold text-amber-900 hover:bg-amber-100">
        <Scale className="h-4 w-4" aria-hidden /> Law changing
      </button>
      <dialog ref={ref} aria-labelledby="ret-law-title" className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-slate-200 bg-card p-0 text-left text-slate-900 shadow-2xl backdrop:bg-slate-900/40">
        <div className="space-y-4 p-6 text-sm leading-relaxed text-slate-700">
          <div className="flex items-start justify-between gap-4">
            <h2 id="ret-law-title" className="text-lg font-semibold text-slate-900">Retentions are set to be banned</h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="rounded-md p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">What&apos;s happened</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li><strong>March 2026:</strong> the government said it plans to ban retentions in construction contracts, to stop small firms losing money when a customer goes bust or won&apos;t pay.</li>
              <li><strong>July 2026:</strong> it published the Commercial Payments Bill, which would add the ban to the Construction Act. The bill also covers limits on payment terms and interest on late payment.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">What it means for you now</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              <li><strong>It isn&apos;t law yet</strong>, and there&apos;s no start date. Until it is, customers can still keep retention if your contract says so.</li>
              <li><strong>Retention you&apos;re already owed is still owed.</strong> Keep chasing it on the dates in your contract. Worksbridge reminds you.</li>
              <li>Once the ban starts, expect customers to ask for other security instead, such as a bond.</li>
            </ul>
          </div>
          <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Last checked {CHECKED}. This is a summary, not legal advice. Read the <a href={GOV} target="_blank" rel="noopener noreferrer" className="font-medium text-brand-600 underline">government&apos;s announcement</a>, and ask a solicitor about a specific contract.
          </p>
          <div className="flex justify-end"><button type="button" onClick={() => ref.current?.close()} className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700">Got it</button></div>
        </div>
      </dialog>
    </>
  );
}
