import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronDown, ExternalLink, Lock, Unlock } from "lucide-react";
import { Badge } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { PLANS, money, type PlanKey } from "@/lib/plans";
import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { ActivityList } from "../ActivityList";
import { ConfirmAction, InlineForm } from "../Confirm";
import { AddDays, EditBusiness } from "../EditBusiness";
import { reviewBusiness, setComplimentary } from "../actions";
import { ago, billingBadge, field, fmtDate, fmtWhen, loadFirms, planName, STATUS, type Activity } from "../data";
import { chargeState, gbp, invoiceState, listCharges, listInvoices, subscriptionInfo, unix } from "../stripeData";
import { LoginFixes } from "./SupportForms";
import { supportSetStatus, type Member } from "./actions";
import { addSupportNote, supportCancel, supportChangePlan, supportPause, supportRefund, supportResume, supportRetry } from "./billingActions";

export const metadata = { title: "Customer · Support · Worksbridge", robots: { index: false } };

type Detail = { business: { support_access_until: string | null }; members: Member[]; counts: Record<string, number> };
const TABS = [["overview", "Overview"], ["account", "Account details"], ["subscription", "Subscription"], ["billing", "Billing & payments"], ["activity", "Activity history"], ["notes", "Internal notes"]] as const;
const LABELS: Record<string, string> = { customers: "Customers", employees: "Employees", jobs: "Jobs", vehicles: "Vehicles", plant_hire: "Plant hire", owned_plant: "Owned plant", transactions: "Finance entries", expenses: "Expenses" };

function Panel({ title, sub, children, aside }: { title: string; sub?: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-card shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div><h2 className="font-semibold text-slate-900">{title}</h2>{sub && <p className="mt-0.5 text-sm text-slate-500">{sub}</p>}</div>{aside}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}
const Fact = ({ k, v }: { k: string; v: React.ReactNode }) => <div><dt className="text-xs text-slate-500">{k}</dt><dd className="mt-0.5 text-sm font-medium text-slate-900">{v}</dd></div>;

/** One customer: tabs for everything support needs, and an actions menu. Every change is checked by the database and logged. */
export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const access = await supportAccess(`/support/${id}`);
  const asked = (await searchParams).tab;
  const tab = (TABS.find(([k]) => k === asked) ?? TABS[0])[0];
  const supabase = await createClient();
  const [firms, detailQ, timelineQ, idsQ] = await Promise.all([
    loadFirms(),
    supabase.rpc("admin_firm_detail", { bid: id }),
    supabase.rpc("support_timeline", { bid: id }),
    access.billing ? supabase.rpc("support_billing_ids", { bid: id }) : Promise.resolve({ data: null }),
  ]);
  const f = firms.find((x) => x.id === id);
  if (!f || detailQ.error || !detailQ.data) notFound();
  const d = detailQ.data as Detail;
  const timeline = (timelineQ.data ?? []) as Activity[];
  const ids = ((idsQ.data ?? []) as { stripe_customer_id: string | null; stripe_subscription_id: string | null }[])[0] ?? null;
  const open = !!d.business.support_access_until && new Date(d.business.support_access_until) > new Date();
  const [sub, charges, invoices] = await Promise.all([
    tab === "subscription" || tab === "billing" || tab === "overview" ? subscriptionInfo(ids?.stripe_subscription_id ?? null, ids?.stripe_customer_id ?? null) : null,
    tab === "billing" && ids?.stripe_customer_id ? listCharges({ customer: ids.stripe_customer_id }) : null,
    tab === "billing" && ids?.stripe_customer_id ? listInvoices({ customer: ids.stripe_customer_id }) : null,
  ]);
  const [bLabel, bTone] = billingBadge(f.billing_status);
  const hasSub = !!ids?.stripe_subscription_id && sub && sub.status !== "canceled";

  const actions = (
    <details className="group relative">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700">Actions <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden /></summary>
      <div className="absolute right-0 z-30 mt-2 w-64 space-y-1 rounded-lg border border-slate-200 bg-card p-2 shadow-xl">
        <p className="px-3 pt-1 text-xs font-medium text-slate-400">Account</p>
        <Link href={`/support/${id}?tab=account`} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">Edit details and logins</Link>
        {access.billing && f.status === "pending" && <>
          <ConfirmAction trigger="menu" label="Approve sign-up" title={`Approve ${f.name}?`} confirm="Approve" action={reviewBusiness.bind(null, id, "active")}><p>They can start using Worksbridge straight away.</p></ConfirmAction>
          <ConfirmAction trigger="menu" tone="danger" label="Reject sign-up" title={`Reject ${f.name}?`} confirm="Reject" action={reviewBusiness.bind(null, id, "rejected")}><p>They won&apos;t be able to use Worksbridge. You can approve them later.</p></ConfirmAction>
        </>}
        {access.suspend && f.status !== "pending" && (f.status === "suspended"
          ? <ConfirmAction trigger="menu" label="Reinstate account" title={`Reinstate ${f.name}?`} confirm="Reinstate" reason="e.g. Payment received" action={supportSetStatus.bind(null, id, false)}><p>Everyone in this firm can log in again.</p></ConfirmAction>
          : <ConfirmAction trigger="menu" tone="danger" label="Suspend account" title={`Suspend ${f.name}?`} confirm="Suspend now" reason="e.g. Unpaid for 30 days" action={supportSetStatus.bind(null, id, true)}><p>Everyone in this firm is locked out straight away. Their data is kept and nothing is deleted. Their subscription is <strong>not</strong> cancelled: do that separately if needed.</p></ConfirmAction>)}
        <p className="px-3 pt-2 text-xs font-medium text-slate-400">Subscription</p>
        <Link href={`/support/${id}?tab=subscription`} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">Change plan, cancel or pause</Link>
        <Link href={`/support/${id}?tab=billing`} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">Payments, refunds and retries</Link>
        <p className="px-3 pt-2 text-xs font-medium text-slate-400">Notes</p>
        <Link href={`/support/${id}?tab=notes`} className="block rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">Add an internal note</Link>
      </div>
    </details>
  );

  return (
    <SupportShell access={access} section="customers">
      <Link href="/support/customers" className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden /> Customers</Link>
      <PageTitle title={f.name} sub={<span className="flex flex-wrap items-center gap-2">
        <Badge tone={STATUS[f.status][1]}>{STATUS[f.status][0]}</Badge><Badge tone={bTone}>{bLabel}</Badge>
        <span>{planName(f.plan)} · joined {fmtDate(f.created_at)} · last active {ago(f.last_login).toLowerCase()}</span>
        <span className="font-mono text-xs text-slate-400">ID {f.id}</span></span>}>{actions}</PageTitle>

      <nav className="-mb-2 flex gap-1 overflow-x-auto border-b border-slate-200" aria-label="Customer sections">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`/support/${id}?tab=${k}`} aria-current={tab === k ? "page" : undefined}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${tab === k ? "border-brand-600 text-slate-900" : "border-transparent text-slate-500 hover:text-slate-900"}`}>{label}</Link>
        ))}
      </nav>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Panel title="At a glance">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Fact k="Owner" v={<>{f.owner_name || "No name"}<span className="block text-xs font-normal text-slate-500">{f.owner_email}</span></>} />
                <Fact k="Business email" v={f.email ?? "–"} />
                <Fact k="Phone" v={f.phone ?? "–"} />
                <Fact k="Plan" v={`${planName(f.plan)}${f.plan in PLANS ? ` · £${money(PLANS[f.plan as PlanKey].monthly)}/mo` : ""}`} />
                <Fact k={f.billing_status === "trialing" ? "Trial ends" : "Renews"} v={fmtDate(f.billing_status === "trialing" ? f.trial_ends_at : f.current_period_end)} />
                <Fact k="Logins" v={f.member_count} />
                <Fact k="Card on file" v={sub?.card ?? "–"} />
                <Fact k="Company number" v={f.company_number ?? "–"} />
                <Fact k="Marketing emails" v={f.owner_marketing ? "Opted in" : "Not opted in"} />
              </dl>
            </Panel>
            <Panel title="Recent activity" aside={<Link href={`/support/${id}?tab=activity`} className="text-sm font-medium text-brand-600 hover:text-brand-500">See all</Link>}>
              <div className="-m-5"><ActivityList items={timeline.slice(0, 6)} /></div>
            </Panel>
          </div>
          <div className="space-y-6">
            <div className={`flex gap-3 rounded-lg border p-4 text-sm ${open ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-slate-200 bg-card text-slate-700"}`}>
              {open ? <Unlock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /> : <Lock className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />}
              <div>{open ? <>Support access is on until {fmtWhen(d.business.support_access_until)}.</> : <>Support access is off. The owner can allow it under Settings → Support access.</>}
                {open && access.import && <Link href={`/support/${id}/import`} className="mt-2 block font-semibold text-emerald-800 underline">Import data for them</Link>}</div>
            </div>
            <Panel title="What they've stored" sub="Counts only. Their records stay private.">
              <dl className="grid grid-cols-2 gap-2 text-sm">
                {Object.entries(d.counts).map(([k, v]) => <div key={k} className="rounded-md bg-slate-50 px-3 py-2"><dt className="text-xs text-slate-500">{LABELS[k] ?? k}</dt><dd className="font-semibold text-slate-900">{v}</dd></div>)}
              </dl>
            </Panel>
          </div>
        </div>
      )}

      {tab === "account" && (
        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <Panel title="Business details" sub="Shown on their invoices. Changes are saved straight away and logged.">
              {access.billing ? <EditBusiness b={f} /> : <p className="text-sm text-slate-500">Your support level can&apos;t edit business details.</p>}
            </Panel>
          </div>
          <div className="lg:col-span-2">
            <Panel title="Logins" sub="Password resets, email changes and 2-step resets are logged and the owner can see them.">
              <ul className="-my-3 divide-y divide-slate-100">
                {d.members.map((m) => (
                  <li key={m.user_id} className="py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-slate-900">{m.full_name || "No name"}</span>
                      <Badge tone="grey">{m.role.charAt(0).toUpperCase() + m.role.slice(1)}</Badge>
                      {!m.confirmed && <Badge tone="amber">Not confirmed</Badge>}
                      {m.two_factor && <Badge tone="green">2-step on</Badge>}
                    </div>
                    <p className="text-xs text-slate-500">{m.email} · last login {fmtWhen(m.last_sign_in_at)}</p>
                    {access.logins && <LoginFixes bid={id} userId={m.user_id} confirmed={m.confirmed} twoFactor={m.two_factor} otherFirms={m.other_firms} />}
                  </li>
                ))}
                {d.members.length === 0 && <li className="py-3 text-sm text-slate-500">No logins yet.</li>}
              </ul>
            </Panel>
          </div>
        </div>
      )}

      {tab === "subscription" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            <Panel title="Current subscription">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                <Fact k="Plan" v={planName(f.plan)} />
                <Fact k="Status" v={<Badge tone={bTone}>{bLabel}</Badge>} />
                <Fact k="Billed" v={sub ? `${gbp(sub.amount ?? 0)} a ${sub.interval ?? "month"} + VAT` : "–"} />
                <Fact k="Started" v={sub ? unix(sub.started) : fmtDate(f.created_at)} />
                <Fact k={f.billing_status === "trialing" ? "Trial ends" : "Next payment"} v={f.billing_status === "trialing" ? fmtDate(f.trial_ends_at) : sub ? unix(sub.period_end) : fmtDate(f.current_period_end)} />
                <Fact k="Card" v={sub?.card ?? "–"} />
              </dl>
              {sub?.cancel_at_period_end && <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Set to cancel on {unix(sub.period_end)}. They keep access until then.</p>}
              {sub?.paused && <p className="mt-4 rounded-md bg-slate-100 px-3 py-2 text-sm text-slate-700">Payments are paused. They keep access and aren&apos;t charged.</p>}
              {!ids?.stripe_subscription_id && access.billing && <p className="mt-4 text-sm text-slate-500">No Stripe subscription yet. They choose a plan on their own Billing page; until then you can extend their trial or give free access.</p>}
            </Panel>
            {access.billing && f.status === "active" && f.billing_status !== "comped" && (
              <Panel title="Add free days" sub="For goodwill, or to cover a problem.">
                <AddDays id={id} paying={f.billing_status === "active" || f.billing_status === "past_due"} />
              </Panel>
            )}
            <Panel title="Subscription history" sub="Changes made by support and payment events we recorded.">
              <div className="-m-5"><ActivityList items={timeline.filter((a) => /plan|subscription|free|days|refund|payment|trial/i.test(a.action))} /></div>
            </Panel>
          </div>
          {access.billing && (
            <Panel title="Change subscription" sub="Each step asks you to confirm first and says what it does to their bill.">
              <div className="flex flex-col gap-2">
                {hasSub && (
                  <ConfirmAction trigger="primary" label="Upgrade or downgrade" title="Change plan" confirm="Change plan" reason="e.g. Asked by phone to upgrade" action={supportChangePlan.bind(null, id)}>
                    <p>The change happens now. Stripe works out the difference for the rest of this billing period and adds it to (or takes it off) their next invoice. Their renewal date doesn&apos;t change.</p>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="text-sm font-medium text-slate-700">Plan<select name="plan" defaultValue={f.plan in PLANS ? f.plan : "professional"} className={field}>{(Object.keys(PLANS) as PlanKey[]).map((k) => <option key={k} value={k}>{PLANS[k].name} · £{money(PLANS[k].monthly)}/mo</option>)}</select></label>
                      <label className="text-sm font-medium text-slate-700">Billed<select name="interval" defaultValue={sub?.interval ?? "month"} className={field}><option value="month">Monthly</option><option value="year">Yearly</option></select></label>
                    </div>
                  </ConfirmAction>
                )}
                {hasSub && (sub!.cancel_at_period_end || sub!.paused) && (
                  <ConfirmAction label={sub!.paused ? "Resume payments" : "Withdraw cancellation"} title="Reactivate subscription" confirm="Reactivate" action={supportResume.bind(null, id)}>
                    <p>{sub!.paused ? "Payments start again from their next renewal date." : `The subscription carries on after ${unix(sub!.period_end)} and they're billed as normal.`}</p>
                  </ConfirmAction>
                )}
                {hasSub && !sub!.paused && (
                  <ConfirmAction label="Pause payments" title="Pause payments" confirm="Pause" reason="e.g. Off work for a month" action={supportPause.bind(null, id)}>
                    <p>They keep full access, but invoices aren&apos;t charged until you resume. Use this sparingly: it&apos;s free time.</p>
                  </ConfirmAction>
                )}
                {hasSub && !sub!.cancel_at_period_end && (
                  <ConfirmAction tone="danger" label="Cancel subscription" title="Cancel subscription" confirm="Cancel subscription" reason="e.g. Closing the business" action={supportCancel.bind(null, id)}>
                    <fieldset className="space-y-2">
                      <label className="flex gap-2"><input type="radio" name="when" value="end" defaultChecked /> <span><strong className="text-slate-900">At the end of the paid period</strong> ({unix(sub!.period_end)}). Full access until then. Recommended.</span></label>
                      <label className="flex gap-2"><input type="radio" name="when" value="now" /> <span><strong className="text-slate-900">Right now.</strong> The account goes read-only straight away. Nothing is refunded automatically: refund from the Billing tab if needed.</span></label>
                    </fieldset>
                  </ConfirmAction>
                )}
                {f.status === "active" && (f.billing_status === "comped"
                  ? <ConfirmAction label="Remove free access" title="Remove free access" confirm="Remove" action={setComplimentary.bind(null, id, false)}><p>They go back to their trial or paid plan. If neither is live, the account becomes read-only until they subscribe.</p></ConfirmAction>
                  : <ConfirmAction label="Give free access" title="Give free access" confirm="Give free access" action={setComplimentary.bind(null, id, true)}><p>Everything is unlocked with no charge, with no end date. Payment updates from Stripe won&apos;t change this account until you remove it. Cancel any Stripe subscription separately so they aren&apos;t charged.</p></ConfirmAction>)}
                <p className="pt-1 text-xs text-slate-500">To change a trial end date, use Account details. If a subscription has fully ended, they subscribe again from their Billing page (their data is still there).</p>
              </div>
            </Panel>
          )}
        </div>
      )}

      {tab === "billing" && (!access.billing ? <Panel title="Billing & payments"><p className="text-sm text-slate-500">Your support level can&apos;t see billing.</p></Panel> : (
        <div className="space-y-6">
          <Panel title="Payments" sub="Card payments from Stripe. Card numbers are never shown here." aside={ids?.stripe_customer_id && <a href={`https://dashboard.stripe.com/customers/${ids.stripe_customer_id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-500">Open in Stripe <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a>}>
            {!ids?.stripe_customer_id ? <p className="text-sm text-slate-500">No payments yet: they haven&apos;t subscribed.</p> : !charges ? <p className="text-sm text-slate-500">Couldn&apos;t reach Stripe just now.</p> : (
              <div className="-m-5 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="border-b border-slate-100 text-left text-xs font-medium text-slate-500"><tr><th className="px-5 py-2.5">Date</th><th className="px-5 py-2.5 text-right">Amount</th><th className="px-5 py-2.5">Status</th><th className="px-5 py-2.5">Reference</th><th /></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {charges.map((c) => {
                      const [label, tone] = chargeState(c);
                      const left = c.amount - c.amount_refunded;
                      return (
                        <tr key={c.id}>
                          <td className="px-5 py-3 text-slate-600">{unix(c.created)}</td>
                          <td className="px-5 py-3 text-right tabular-nums text-slate-900">{gbp(c.amount)}{c.amount_refunded > 0 && <span className="block text-xs text-slate-500">{gbp(c.amount_refunded)} refunded</span>}</td>
                          <td className="px-5 py-3"><Badge tone={tone}>{label}</Badge>{c.failure_message && <span className="block text-xs text-red-700">{c.failure_message}</span>}</td>
                          <td className="px-5 py-3 font-mono text-xs text-slate-500">{c.id}{c.receipt_url && <a href={c.receipt_url} target="_blank" rel="noopener noreferrer" className="ml-2 font-sans text-brand-600 hover:underline">Receipt</a>}</td>
                          <td className="px-5 py-3 text-right">{c.status === "succeeded" && left > 0 && (
                            <ConfirmAction label="Refund" tone="danger" title={`Refund ${gbp(c.amount)} payment`} confirm="Refund" reason="e.g. Charged after they asked to cancel" action={supportRefund.bind(null, id)}>
                              <input type="hidden" name="charge" value={c.id} />
                              <p>Up to <strong>{gbp(left)}</strong> can be refunded. Leave the amount empty to refund all of it.</p>
                              <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-900">A <strong>full</strong> refund ends their plan straight away and the account goes read-only, as our terms say. A part refund doesn&apos;t change their plan.</p>
                              <label className="block text-sm font-medium text-slate-700">Amount in £ (optional)<input name="amount" inputMode="decimal" placeholder={(left / 100).toFixed(2)} className={field} /></label>
                            </ConfirmAction>
                          )}</td>
                        </tr>
                      );
                    })}
                    {charges.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-slate-500">No payments yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
          {invoices && invoices.length > 0 && (
            <Panel title="Invoices" sub="Stripe's invoices for their subscription. Retry an unpaid one after they update their card.">
              <div className="-m-5 overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead className="border-b border-slate-100 text-left text-xs font-medium text-slate-500"><tr><th className="px-5 py-2.5">Invoice</th><th className="px-5 py-2.5">Date</th><th className="px-5 py-2.5 text-right">Total</th><th className="px-5 py-2.5">Status</th><th /></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((i) => {
                      const [label, tone] = invoiceState(i);
                      return (
                        <tr key={i.id}>
                          <td className="px-5 py-3 font-medium text-slate-900">{i.hosted_invoice_url ? <a href={i.hosted_invoice_url} target="_blank" rel="noopener noreferrer" className="hover:text-brand-600">{i.number ?? i.id}</a> : i.number ?? i.id}</td>
                          <td className="px-5 py-3 text-slate-600">{unix(i.created)}</td>
                          <td className="px-5 py-3 text-right tabular-nums">{gbp(i.total)}</td>
                          <td className="px-5 py-3"><Badge tone={tone}>{label}</Badge>{i.status === "open" && i.next_payment_attempt && <span className="ml-2 text-xs text-slate-500">Stripe retries {unix(i.next_payment_attempt)}</span>}</td>
                          <td className="px-5 py-3 text-right">{i.status === "open" && (
                            <ConfirmAction label="Retry now" title="Retry this payment" confirm="Charge the card" action={supportRetry.bind(null, id)}>
                              <input type="hidden" name="invoice" value={i.id} />
                              <p>Stripe charges <strong>{gbp(i.amount_due)}</strong> to the card on file right now. If it works, the account becomes active again.</p>
                            </ConfirmAction>
                          )}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}
        </div>
      ))}

      {tab === "activity" && <Panel title="Activity history" sub="Everything support and the firm's owners did on this account, newest first."><div className="-m-5"><ActivityList items={timeline} /></div></Panel>}

      {tab === "notes" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Panel title="Internal notes" sub="Only the support team sees these. Notes can't be edited or deleted, so they stay a true record.">
              <div className="-m-5"><ActivityList items={timeline.filter((a) => a.kind === "note")} /></div>
            </Panel>
          </div>
          <Panel title="Add a note">
            <InlineForm action={addSupportNote.bind(null, id)} submit="Save note">
              <textarea name="body" required maxLength={2000} rows={6} placeholder="e.g. Called Dan, wants yearly billing from April. Follow up 1 Apr." className={field} />
            </InlineForm>
          </Panel>
        </div>
      )}
    </SupportShell>
  );
}
