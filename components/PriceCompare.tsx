"use client";

import { useState } from "react";
import Link from "next/link";
import { money, PLANS, type PlanKey } from "@/lib/plans";

// Typical per-person job apps, checked on review sites in December 2026 (keep dated: advertising rules).
const PER_USER_LOW = 28;
const PER_USER_HIGH = 40;

const planFor = (n: number): PlanKey => (n <= (PLANS.starter.staff ?? 0) ? "starter" : n <= (PLANS.professional.staff ?? 0) ? "professional" : "business");

/** Drag the team size: what per-person apps cost vs Worksbridge's one price. */
export function PriceCompare() {
  const [n, setN] = useState(6);
  const plan = planFor(n);
  const ours = PLANS[plan].monthly;
  const low = n * PER_USER_LOW;
  const high = n * PER_USER_HIGH;
  const saving = Math.max(0, (low - ours) * 12);
  return (
    <div className="rounded-2xl border border-slate-200 bg-card p-6 sm:p-8">
      <label htmlFor="team" className="flex items-baseline justify-between gap-4 text-lg font-semibold text-slate-900">
        How many people need a login?
        <output htmlFor="team" className="font-display text-4xl font-extrabold tabular-nums text-brand-600">{n}</output>
      </label>
      <input id="team" type="range" min={1} max={100} value={n} onChange={(e) => setN(Number(e.target.value))} className="mt-4 w-full accent-[var(--color-brand-600)]" aria-describedby="team-note" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg bg-slate-100 p-5">
          <p className="text-sm font-medium text-slate-600">Typical per-person job app</p>
          <p className="mt-1 text-3xl font-bold tabular-nums text-slate-500 line-through decoration-2">£{low}–£{high}</p>
          <p className="text-sm text-slate-500">a month, £{PER_USER_LOW}–£{PER_USER_HIGH} for each person</p>
        </div>
        <div className="rounded-lg bg-forest-900 p-5 [&_p]:!text-white">
          <p className="text-sm font-medium text-brand-600">Worksbridge {PLANS[plan].name}</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">£{money(ours)}</p>
          <p className="text-sm text-slate-700">a month for the whole business</p>
        </div>
      </div>
      {saving > 0 && <p className="mt-5 text-lg text-slate-900">That&apos;s at least <strong className="text-brand-600">£{Math.round(saving).toLocaleString("en-GB")} a year</strong> back in your pocket.</p>}
      <p id="team-note" className="mt-2 text-xs text-slate-500">Per-person prices are typical of popular UK job management apps on review sites, December 2026. All prices exclude VAT.</p>
      <Link href="/signup" className="mt-5 inline-block rounded-md bg-brand-600 px-6 py-3 font-bold text-white hover:bg-brand-500">Try it free for 14 days</Link>
    </div>
  );
}
