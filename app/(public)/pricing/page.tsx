import { Check } from "lucide-react";
import { money, PLANS, QUOTE_NOTE, TRIAL_DAYS, type PlanKey } from "@/lib/plans";

export const metadata = { title: "Prices — Worksbridge" };

export default function PricingPage() {
  return (
    <>
      <h1>Simple prices for trade businesses</h1>
      <p>Every plan starts with a {TRIAL_DAYS}-day free trial with everything included. No card needed to start. Prices exclude VAT. Pay yearly and get 2 months free.</p>
      <div className="grid gap-4 pt-2 md:grid-cols-3">
        {(Object.keys(PLANS) as PlanKey[]).map((k) => (
          <section key={k} className={`rounded-lg border p-5 ${k === "professional" ? "border-brand-500 ring-2 ring-brand-500" : "border-slate-200"}`}>
            <h2>{PLANS[k].name}</h2>
            <p className="mt-1 text-3xl font-bold text-slate-900">£{money(PLANS[k].monthly)}<span className="text-sm font-normal text-slate-500"> /month</span></p>
            <p className="text-xs text-slate-500">or £{money(PLANS[k].yearly)} a year</p>
            <ul className="mt-3 list-none space-y-2 pl-0">
              {PLANS[k].features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-1 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{f}</li>)}
            </ul>
          </section>
        ))}
      </div>
      <p>{QUOTE_NOTE}</p>
      <p>Pay by card, Apple Pay, Google Pay or UK Direct Debit. Cancel any time.</p>
      <p><a href="/signup" className="inline-block rounded-md bg-brand-600 px-5 py-2.5 font-semibold text-white no-underline hover:bg-brand-500">Start your free trial</a></p>
    </>
  );
}
