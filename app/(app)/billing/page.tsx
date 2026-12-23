import { Check } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { Badge, Card } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { billingState, money, PLANS, TRIAL_DAYS, type Interval, type PlanKey } from "@/lib/plans";
import { stripeReady } from "@/lib/stripe";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { openPortal, startCheckout } from "./actions";
import { ReferralCard } from "@/components/ReferralCard";
import { TrustpilotBox } from "@/components/TrustpilotBox";
import { adminClient } from "@/lib/supabase/admin";

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ interval?: string; success?: string; error?: string }> }) {
  const me = await getCurrentMember();
  const sp = await searchParams;
  const interval: Interval = sp.interval === "year" ? "year" : "month";
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("plan, billing_status, trial_ends_at, current_period_end, billing_interval, stripe_customer_id, referral_code").eq("id", me!.member!.business!.id).maybeSingle();
  const b = (data ?? { plan: "trial", billing_status: "trialing", trial_ends_at: null }) as { plan: string; billing_status: string; trial_ends_at: string | null; current_period_end: string | null; billing_interval: string | null; stripe_customer_id: string | null };
  const s = billingState(b);
  const isOwner = me!.member!.role === "owner";
  const ready = stripeReady();
  // Other firms' rows are hidden from users, so count referrals with the server key (counts only).
  const db = adminClient();
  const bid = me!.member!.business!.id;
  const [joinedQ, rewardedQ] = db ? await Promise.all([
    db.from("businesses").select("id", { count: "exact", head: true }).eq("referred_by", bid),
    db.from("referral_rewards").select("referred_business", { count: "exact", head: true }).eq("referrer", bid),
  ]) : [{ count: 0 }, { count: 0 }];
  const code = (data as { referral_code?: string } | null)?.referral_code;
  const current = b.billing_status === "active" || b.billing_status === "past_due" ? b.plan : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Plan and billing</h1>
        <p className="text-sm text-slate-500">
          {s.comped ? "You have complimentary access." :
           s.inTrial ? `Free trial: ${s.trialLeft} day${s.trialLeft === 1 ? "" : "s"} left (ends ${formatDate(new Date(b.trial_ends_at!))}).` :
           current ? `${PLANS[current as PlanKey]?.name ?? current} plan, billed ${b.billing_interval === "year" ? "yearly" : "monthly"}${b.current_period_end ? `, renews ${formatDate(new Date(b.current_period_end))}` : ""}.` :
           "Your free trial has ended. Choose a plan to carry on using Worksbridge — nothing has been deleted."}
        </p>
      </div>

      {sp.success && <p role="status" className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">Thank you. Your payment is being confirmed — this page updates within a minute.</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-700">Online payment isn&apos;t available just yet. Please contact Worksbridge to subscribe.</p>}
      {s.pastDue && <p role="alert" className="rounded-lg bg-amber-50 p-4 text-sm text-amber-800">Your last payment didn&apos;t go through. Stripe will try again — please update your payment details to avoid losing access.</p>}
      <p className="text-sm text-slate-500">Changed your mind? You have 14 days after paying to cancel for a full refund. See our <a href="/refunds" className="font-medium text-brand-600 underline">refund policy</a>.</p>
      {!ready && !s.comped && <p className="rounded-lg bg-blue-50 p-4 text-sm text-slate-700">Online payment is being set up. Your {TRIAL_DAYS}-day trial gives full access in the meantime.</p>}

      {!s.comped && (
        <>
          <nav className="flex w-fit gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium" aria-label="Billing period">
            {(["month", "year"] as Interval[]).map((i) => (
              <a key={i} href={`/billing?interval=${i}`} aria-current={interval === i ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${interval === i ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                {i === "month" ? "Monthly" : "Yearly — 2 months free"}
              </a>
            ))}
          </nav>
          <div className="grid gap-4 md:grid-cols-3">
            {(Object.keys(PLANS) as PlanKey[]).map((key) => {
              const p = PLANS[key];
              const isCurrent = current === key;
              return (
                <Card key={key} title={p.name} className={key === "professional" ? "ring-2 ring-brand-500" : ""}>
                  {key === "professional" && <Badge tone="blue">Most popular</Badge>}
                  <p className="mt-2 text-3xl font-bold text-slate-900">
                    £{money(interval === "month" ? p.monthly : p.yearly)}
                    <span className="text-sm font-normal text-slate-500"> /{interval === "month" ? "month" : "year"} + VAT</span>
                  </p>
                  <ul className="mt-4 space-y-2 text-sm text-slate-700">
                    {p.features.map((f) => <li key={f} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{f}</li>)}
                  </ul>
                  <div className="mt-5">
                    {isCurrent ? (
                      <Badge tone="green">Your plan</Badge>
                    ) : isOwner && ready && !current ? (
                      <form action={startCheckout.bind(null, key, interval)}>
                        <SubmitButton className="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Choose {p.name}</SubmitButton>
                      </form>
                    ) : !isOwner ? (
                      <p className="text-xs text-slate-500">Only the business owner can change the plan.</p>
                    ) : null}
                  </div>
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-slate-500">Pay by card, Apple Pay, Google Pay or Direct Debit through Stripe. Worksbridge never sees your card details. Cancel any time.</p>
        </>
      )}

      {code && (me!.member!.role === "owner" || me!.member!.role === "admin") && <ReferralCard link={`https://worksbridge.co.uk/signup?ref=${code}`} joined={joinedQ.count ?? 0} rewarded={rewardedQ.count ?? 0} />}

      {(me!.member!.role === "owner" || me!.member!.role === "admin") && (
        <Card title="Enjoying Worksbridge?" subtitle="A quick review on Trustpilot helps other trade firms find us. Good or bad, we read every one.">
          <TrustpilotBox />
        </Card>
      )}

      {isOwner && b.stripe_customer_id && ready && (
        <Card title="Manage subscription" subtitle="Change plan, update payment details, download receipts or cancel">
          <form action={openPortal}><SubmitButton className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Open billing portal</SubmitButton></form>
        </Card>
      )}
    </div>
  );
}
