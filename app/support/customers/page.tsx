import Link from "next/link";
import { Badge } from "@/components/ui";
import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { ago, billingBadge, fmtDate, loadFirms, needsAttention, planName, quiet, STATUS, type Firm } from "../data";

export const metadata = { title: "Customers · Support · Worksbridge", robots: { index: false } };

type Q = { q?: string; status?: string; billing?: string; plan?: string; since?: string; show?: string; sort?: string };
const select = "rounded-md border border-slate-300 bg-card px-2.5 py-2 text-sm text-slate-800";
const SORTS: Record<string, [string, (a: Firm, b: Firm) => number]> = {
  newest: ["Newest first", (a, b) => b.created_at.localeCompare(a.created_at)],
  oldest: ["Oldest first", (a, b) => a.created_at.localeCompare(b.created_at)],
  seen: ["Recently active", (a, b) => (b.last_login ?? "").localeCompare(a.last_login ?? "")],
  name: ["Name A to Z", (a, b) => a.name.localeCompare(b.name)],
};

/** Every customer, with search (name, owner, email, company number, account ID), filters and sorting. All in the address bar, so a view can be shared. */
export default async function CustomersPage({ searchParams }: { searchParams: Promise<Q> }) {
  const access = await supportAccess("/support/customers");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const firms = (await loadFirms()).filter((f) =>
    (!q || [f.name, f.owner_name, f.owner_email, f.email, f.company_number, f.id, f.phone].some((v) => v?.toLowerCase().includes(q))) &&
    (!sp.status || f.status === sp.status) &&
    (!sp.billing || f.billing_status === sp.billing) &&
    (!sp.plan || f.plan === sp.plan) &&
    (!sp.since || f.created_at.slice(0, 10) >= sp.since) &&
    (sp.show !== "attention" || needsAttention(f)) &&
    (sp.show !== "quiet" || quiet(f)),
  ).sort((SORTS[sp.sort ?? ""] ?? SORTS.newest)[1]);
  const filtered = Object.entries(sp).some(([k, v]) => v && k !== "sort");

  return (
    <SupportShell access={access} section="customers">
      <PageTitle title="Customers" sub={`${firms.length} ${firms.length === 1 ? "account" : "accounts"}${filtered ? " match" : ""}`} />

      <form className="flex flex-wrap items-end gap-2 rounded-lg border border-slate-200 bg-card p-3 shadow-sm">
        <input name="q" type="search" defaultValue={sp.q} placeholder="Search name, email, company no. or ID" aria-label="Search" className={`${select} min-w-56 flex-1`} />
        <select name="status" defaultValue={sp.status ?? ""} aria-label="Account status" className={select}>
          <option value="">Any account status</option>
          {Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select name="billing" defaultValue={sp.billing ?? ""} aria-label="Payment status" className={select}>
          <option value="">Any payment status</option>
          {["trialing", "active", "past_due", "unpaid", "canceled", "comped"].map((k) => <option key={k} value={k}>{billingBadge(k)[0]}</option>)}
        </select>
        <select name="plan" defaultValue={sp.plan ?? ""} aria-label="Plan" className={select}>
          <option value="">Any plan</option>
          {["trial", "starter", "professional", "business"].map((k) => <option key={k} value={k}>{planName(k)}</option>)}
        </select>
        <label className="flex items-center gap-1.5 text-sm text-slate-600">Joined since<input name="since" type="date" defaultValue={sp.since} className={select} /></label>
        <select name="sort" defaultValue={sp.sort ?? "newest"} aria-label="Sort" className={select}>
          {Object.entries(SORTS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
        </select>
        {sp.show && <input type="hidden" name="show" value={sp.show} />}
        <button className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700">Apply</button>
        {filtered && <Link href="/support/customers" className="px-2 py-2 text-sm font-medium text-slate-500 hover:text-slate-900">Clear</Link>}
      </form>

      <div className="flex flex-wrap gap-2 text-sm">
        {[["", "All"], ["attention", "Needs attention"], ["quiet", "Not seen for 14+ days"]].map(([k, label]) => (
          <Link key={k} href={k ? `/support/customers?show=${k}` : "/support/customers"} aria-current={(sp.show ?? "") === k ? "page" : undefined}
            className={`rounded-full px-3 py-1 font-medium ${(sp.show ?? "") === k ? "bg-slate-900 text-white" : "bg-card text-slate-600 ring-1 ring-slate-200 hover:text-slate-900"}`}>{label}</Link>
        ))}
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-card shadow-sm">
        <table className="w-full min-w-[760px] text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium text-slate-500">
            <tr><th className="px-4 py-2.5">Business</th><th className="px-4 py-2.5">Owner</th><th className="px-4 py-2.5">Account</th><th className="px-4 py-2.5">Subscription</th><th className="px-4 py-2.5">Joined</th><th className="px-4 py-2.5">Last active</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {firms.map((f) => (
              <tr key={f.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/support/${f.id}`} className="font-medium text-slate-900 hover:text-brand-600">{f.name}</Link>
                  <span className="block font-mono text-[11px] text-slate-400">{f.id.slice(0, 8)}</span>
                </td>
                <td className="px-4 py-3">
                  <span className="block text-slate-800">{f.owner_name || "No name"}</span>
                  <span className="block text-xs text-slate-500">{f.owner_email ?? "No owner"}{f.owner_email && !f.owner_email_confirmed && " · not confirmed"}</span>
                </td>
                <td className="px-4 py-3"><Badge tone={STATUS[f.status][1]}>{STATUS[f.status][0]}</Badge></td>
                <td className="px-4 py-3">
                  <Badge tone={billingBadge(f.billing_status)[1]}>{billingBadge(f.billing_status)[0]}</Badge>
                  <span className="ml-1.5 text-xs text-slate-500">{planName(f.plan)}</span>
                </td>
                <td className="px-4 py-3 text-slate-600">{fmtDate(f.created_at)}</td>
                <td className="px-4 py-3 text-slate-600">{ago(f.last_login)}</td>
              </tr>
            ))}
            {firms.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No customers match. Try fewer filters.</td></tr>}
          </tbody>
        </table>
      </div>
    </SupportShell>
  );
}
