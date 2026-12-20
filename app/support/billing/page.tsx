import Link from "next/link";
import { Badge } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { billingBadge, fmtDate, loadFirms, overdue, planName } from "../data";
import { chargeState, gbp, listCharges, unix } from "../stripeData";

export const metadata = { title: "Billing · Support · Worksbridge", robots: { index: false } };

/** Overdue accounts first, then the latest card payments from Stripe (staff with billing permission only). */
export default async function BillingPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const access = await supportAccess("/support/billing");
  const { show = "all" } = await searchParams;
  const firms = await loadFirms();
  const late = firms.filter(overdue);
  let charges = access.billing ? await listCharges({ limit: 50 }) : null;
  const index = access.billing ? ((await (await createClient()).rpc("support_billing_index")).data ?? []) as { business_id: string; name: string; stripe_customer_id: string }[] : [];
  const firmOf = new Map(index.map((r) => [r.stripe_customer_id, r]));
  if (charges && show === "failed") charges = charges.filter((c) => c.status === "failed");
  if (charges && show === "refunded") charges = charges.filter((c) => c.amount_refunded > 0);

  return (
    <SupportShell access={access} section="billing">
      <PageTitle title="Billing & payments" sub="Overdue accounts and the latest payments. Open a firm to refund or retry a payment." />

      <section className="rounded-lg border border-slate-200 bg-card shadow-sm">
        <header className="border-b border-slate-100 px-5 py-3.5"><h2 className="font-semibold text-slate-900">Overdue accounts <span className="ml-1 rounded-full bg-red-50 px-2 text-xs text-red-700">{late.length}</span></h2></header>
        <ul className="divide-y divide-slate-100">
          {late.map((f) => (
            <li key={f.id}>
              <Link href={`/support/${f.id}?tab=billing`} className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50">
                <span className="min-w-0 flex-1"><span className="block text-sm font-medium text-slate-900">{f.name}</span><span className="block text-xs text-slate-500">{planName(f.plan)} · {f.owner_email}</span></span>
                <Badge tone={billingBadge(f.billing_status)[1]}>{billingBadge(f.billing_status)[0]}</Badge>
                <span className="text-xs text-slate-500">since {fmtDate(f.current_period_end)}</span>
              </Link>
            </li>
          ))}
          {late.length === 0 && <li className="px-5 py-6 text-center text-sm text-slate-500">No overdue accounts.</li>}
        </ul>
      </section>

      <section className="rounded-lg border border-slate-200 bg-card shadow-sm">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h2 className="font-semibold text-slate-900">Latest payments</h2>
          <nav className="flex gap-1 text-sm" aria-label="Filter payments">
            {[["all", "All"], ["failed", "Failed"], ["refunded", "Refunded"]].map(([k, label]) => (
              <Link key={k} href={`/support/billing?show=${k}`} aria-current={show === k ? "page" : undefined}
                className={`rounded-md px-2.5 py-1 font-medium ${show === k ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}>{label}</Link>
            ))}
          </nav>
        </header>
        {!access.billing ? <p className="px-5 py-6 text-sm text-slate-500">Your support level can&apos;t see payments.</p>
          : !charges ? <p className="px-5 py-6 text-sm text-slate-500">Couldn&apos;t reach Stripe just now. Try again in a minute.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-b border-slate-100 text-left text-xs font-medium text-slate-500"><tr><th className="px-5 py-2.5">Date</th><th className="px-5 py-2.5">Business</th><th className="px-5 py-2.5 text-right">Amount</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5">Reference</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {charges.map((c) => {
                  const f = c.customer ? firmOf.get(c.customer) : undefined;
                  const [label, tone] = chargeState(c);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 text-slate-600">{unix(c.created)}</td>
                      <td className="px-5 py-3">{f ? <Link href={`/support/${f.business_id}?tab=billing`} className="font-medium text-slate-900 hover:text-brand-600">{f.name}</Link> : <span className="text-slate-500">Unknown customer</span>}</td>
                      <td className="px-5 py-3 text-right tabular-nums text-slate-900">{gbp(c.amount)}</td>
                      <td className="px-5 py-3"><Badge tone={tone}>{label}</Badge>{c.failure_message && <span className="ml-2 text-xs text-red-700">{c.failure_message}</span>}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">{c.id}</td>
                    </tr>
                  );
                })}
                {charges.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-500">No payments here.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </SupportShell>
  );
}
