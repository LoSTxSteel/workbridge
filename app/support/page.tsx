import Link from "next/link";
import { AlertTriangle, Ban, Building2, Clock, CreditCard, Sparkles, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui";
import { PageTitle, SupportShell, supportAccess } from "./SupportHeader";
import { ActivityList } from "./ActivityList";
import { ago, billingBadge, fmtDate, loadActivity, loadFirms, needsAttention, onTrial, overdue, STATUS } from "./data";

export const metadata = { title: "Support · Worksbridge", robots: { index: false } };

/** Support overview: the numbers that matter, who needs a person, who just joined, and what happened recently. */
export default async function SupportOverview() {
  const access = await supportAccess("/support");
  const [firms, activity] = await Promise.all([loadFirms(), loadActivity(12)]);
  const real = firms.filter((f) => f.status !== "rejected");
  const attention = firms.filter(needsAttention);
  const recent = [...firms].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 6);
  const stats: [string, number, typeof Building2, string, string][] = [
    ["Customers", real.length, Building2, "/support/customers", "text-slate-700 bg-slate-100"],
    ["Paying subscriptions", firms.filter((f) => f.billing_status === "active").length, CreditCard, "/support/subscriptions?billing=active", "text-emerald-700 bg-emerald-50"],
    ["On trial", firms.filter(onTrial).length, Sparkles, "/support/subscriptions?billing=trialing", "text-blue-700 bg-blue-50"],
    ["Cancelled", firms.filter((f) => f.billing_status === "canceled").length, Ban, "/support/subscriptions?billing=canceled", "text-slate-600 bg-slate-100"],
    ["Payment overdue", firms.filter(overdue).length, Clock, "/support/billing", "text-red-700 bg-red-50"],
    ["Need attention", attention.length, AlertTriangle, "/support/customers?show=attention", "text-amber-800 bg-amber-50"],
  ];

  return (
    <SupportShell access={access} section="overview">
      <PageTitle title="Overview" sub={new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" })} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([label, n, Icon, href, tone]) => (
          <Link key={label} href={href} className="group rounded-lg border border-slate-200 bg-card p-4 shadow-sm transition-[border-color,box-shadow] hover:border-slate-300 hover:shadow">
            <span className={`flex h-8 w-8 items-center justify-center rounded-md ${tone}`}><Icon className="h-4 w-4" aria-hidden /></span>
            <p className="mt-3 text-2xl font-semibold tabular-nums text-slate-900">{n}</p>
            <p className="text-sm text-slate-500 group-hover:text-slate-700">{label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-lg border border-slate-200 bg-card shadow-sm lg:col-span-3">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="font-semibold text-slate-900">Needs attention</h2>
            <Link href="/support/customers?show=attention" className="text-sm font-medium text-brand-600 hover:text-brand-500">See all</Link>
          </header>
          <ul className="divide-y divide-slate-100">
            {attention.slice(0, 8).map((f) => (
              <li key={f.id}>
                <Link href={`/support/${f.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{f.name}</span>
                    <span className="block truncate text-xs text-slate-500">{f.owner_email ?? "No owner"}</span>
                  </span>
                  <Badge tone={f.status === "pending" ? "amber" : overdue(f) ? "red" : "blue"}>
                    {f.status === "pending" ? "Review sign-up" : overdue(f) ? "Payment overdue" : `Trial ends ${fmtDate(f.trial_ends_at)}`}
                  </Badge>
                </Link>
              </li>
            ))}
            {attention.length === 0 && <li className="px-5 py-8 text-center text-sm text-slate-500">Nothing needs a person right now.</li>}
          </ul>
        </section>

        <section className="rounded-lg border border-slate-200 bg-card shadow-sm lg:col-span-2">
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900"><UserPlus className="h-4 w-4 text-slate-400" aria-hidden />New sign-ups</h2>
            <Link href="/support/customers?sort=newest" className="text-sm font-medium text-brand-600 hover:text-brand-500">See all</Link>
          </header>
          <ul className="divide-y divide-slate-100">
            {recent.map((f) => (
              <li key={f.id}>
                <Link href={`/support/${f.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-900">{f.name}</span>
                    <span className="block text-xs text-slate-500">{ago(f.created_at)}</span>
                  </span>
                  <Badge tone={STATUS[f.status][1]}>{STATUS[f.status][0]}</Badge>
                  <Badge tone={billingBadge(f.billing_status)[1]}>{billingBadge(f.billing_status)[0]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-card shadow-sm">
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h2 className="font-semibold text-slate-900">Recent activity</h2>
          <Link href="/support/activity" className="text-sm font-medium text-brand-600 hover:text-brand-500">See all</Link>
        </header>
        <ActivityList items={activity} showFirm />
      </section>
    </SupportShell>
  );
}
