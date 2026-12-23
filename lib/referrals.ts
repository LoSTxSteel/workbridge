// "Give a month, get a month": rewards both firms when a referred firm makes its first payment.
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendAlert } from "./alert";
import { PLANS, type PlanKey } from "./plans";
import { stripe } from "./stripe";

export const REF_CODE = /^[a-z0-9]{8}$/;

/** A month's subscription off for one firm: a Stripe credit if they pay by subscription, otherwise a month more trial. */
async function giveMonth(db: SupabaseClient, id: string, why: string) {
  const { data: b } = await db.from("businesses").select("plan, billing_status, stripe_customer_id, trial_ends_at").eq("id", id).maybeSingle();
  if (!b) return;
  const plan = PLANS[b.plan as PlanKey];
  if (b.stripe_customer_id && plan && ["active", "past_due"].includes(b.billing_status)) {
    // Negative balance = credit, taken off their next Stripe invoice. Prices exclude VAT, so this is a month's price before VAT.
    await stripe("POST", `customers/${b.stripe_customer_id}/balance_transactions`, { amount: -Math.round(plan.monthly * 100), currency: "gbp", description: `Referral reward: one month of ${plan.name} (${why})` });
  } else if (b.billing_status !== "comped") {
    const from = b.trial_ends_at && new Date(b.trial_ends_at) > new Date() ? new Date(b.trial_ends_at) : new Date();
    await db.from("businesses").update({ trial_ends_at: new Date(from.getTime() + 30 * 86_400_000).toISOString() }).eq("id", id);
  }
}

/** Call after a paid Stripe invoice. Does nothing unless this firm was referred and hasn't been rewarded yet. */
export async function rewardReferral(db: SupabaseClient, businessId: string) {
  const { data: b } = await db.from("businesses").select("name, referred_by").eq("id", businessId).maybeSingle();
  if (!b?.referred_by) return;
  const { error } = await db.from("referral_rewards").insert({ referred_business: businessId, referrer: b.referred_by });
  if (error) return; // already rewarded (primary key), so never twice
  const { data: r } = await db.from("businesses").select("name").eq("id", b.referred_by).maybeSingle();
  await giveMonth(db, businessId, `referred by ${r?.name ?? "another firm"}`);
  await giveMonth(db, b.referred_by, `referred ${b.name}`);
  await sendAlert("Referral rewarded", `${b.name} made its first payment. Both it and ${r?.name ?? "the referrer"} got a month off.`);
}

/** At sign-up: link the new firm to the firm whose code it used. Server only (service key). */
export async function linkReferral(db: SupabaseClient, userId: string, code: string | null) {
  if (!code || !REF_CODE.test(code)) return;
  const [{ data: m }, { data: referrer }] = await Promise.all([
    db.from("members").select("business_id").eq("user_id", userId).eq("role", "owner").maybeSingle(),
    db.from("businesses").select("id").eq("referral_code", code).maybeSingle(),
  ]);
  if (m && referrer && m.business_id !== referrer.id) await db.from("businesses").update({ referred_by: referrer.id }).eq("id", m.business_id).is("referred_by", null);
}
