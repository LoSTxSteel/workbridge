import Link from "next/link";
import { Badge } from "@/components/ui";
import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { billingBadge, fmtDate, loadFirms, planName } from "../data";
import { PLANS, money, type PlanKey } from "@/lib/plans";

export const metadata = { title: "Subscriptions · Support · Worksbridge", robots: { index: false } };

const TABS = [["", "All"], ["active", "Paying"], ["trialing", "Trial"], ["past_due", "Overdue"], ["canceled", "Cancelled"], ["comped", "Complimentary"]] as const;

/** Every firm's plan and where it stands. Open a firm to change, cancel, pause or reactivate it. */
export default async function SubscriptionsPage({ searchParams }: { searchParams: Promise<{ billing?: string }> }) {
  const access = await supportAccess("/support/subscriptions");
  const { billing = "" } = await searchParams;
  const all = (await loadFirms()).filter((f) => f.status !== "rejected");
  const count = (k: string) => (k ? all.filter((f) => f.billing_status === k || (k === "past_due" && f.billing_status === "unpaid")).length : all.length);
  const rows = all.filter((f) => !billing || f.billing_status === billing || (billing === "past_due" && f.billing_status === "unpaid"))
    .sort((a, b) => (a.current_period_end ?? a.trial_ends_at ?? "").localeCompare(b.current_period_end ?? b.trial_ends_at ?? ""));
  const mrr = all.filter((f) => f.billing_status === "active" && f.plan in PLANS).reduce((s, f) => s + PLANS[f.plan as PlanKey].monthly, 0);

  return (
    <SupportShell access={access} section="subscriptions">
      <PageTitle title="Subscriptions" sub={<>About <strong className="font-semibold text-slate-700">£{money(Math.round(mrr * 100) / 100)}</strong> a month from paying firms, before VAT (yearly plans counted at their monthly price).</>} />
      <nav className="flex flex-wrap gap-1 border-b border-slate-200" aria-label="Filter subscriptions">
        {TABS.map(([k, label]) => (
          <Link key={k} href={k ? `/support/subscriptions?billing=${k}` : "/support/subscriptions"} aria-current={billing === k ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${billing === k ? "border-brand-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"}`}>
            {label} <span className="ml-1 rounded-full bg-slate-100 px-1.5 text-xs text-slate-600">{count(k)}</span>
          </Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-card shadow-sm">
        <table className="w-full min-w-[680px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
            <tr><th className="px-4 py-2.5">Business</th><th className="px-4 py-2.5">Plan</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5">Next date</th><th className="px-4 py-2.5 text-right">Logins</th><th /></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50">
                <td className="px-4 py-3"><Link href={`/support/${f.id}?tab=subscription`} className="font-medium text-slate-900 hover:text-brand-600">{f.name}</Link></td>
                <td className="px-4 py-3 text-slate-700">{planName(f.plan)}{f.plan in PLANS && <span className="text-xs text-slate-500"> · £{money(PLANS[f.plan as PlanKey].monthly)}/mo</span>}</td>
                <td className="px-4 py-3"><Badge tone={billingBadge(f.billing_status)[1]}>{billingBadge(f.billing_status)[0]}</Badge></td>
                <td className="px-4 py-3 text-slate-600">
                  {f.billing_status === "trialing" ? `Trial ends ${fmtDate(f.trial_ends_at)}` : f.billing_status === "active" ? `Renews ${fmtDate(f.current_period_end)}` : f.billing_status === "canceled" ? `Ended ${fmtDate(f.current_period_end)}` : "–"}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-600">{f.member_count}</td>
                <td className="px-4 py-3 text-right"><Link href={`/support/${f.id}?tab=subscription`} className="text-sm font-medium text-brand-600 hover:text-brand-500">Manage</Link></td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No subscriptions here.</td></tr>}
          </tbody>
        </table>
      </div>
    </SupportShell>
  );
}
