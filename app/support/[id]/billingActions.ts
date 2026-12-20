"use server";

import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { PLANS, type Interval, type PlanKey } from "@/lib/plans";
import { livePrice, stripe, stripeReady, subscriptionUpdate, type Sub } from "@/lib/stripe";
import type { SupportState } from "./actions";

/** Billing actions need: support level with billing permission (checked by the database), a firm, and Stripe set up. */
async function billing(bid: string) {
  if (!isUuid(bid)) return { error: "Not found." } as const;
  if (!stripeReady()) return { error: "Stripe isn't set up on the server." } as const;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("support_billing_ids", { bid });
  if (error) return { error: "Your support level can't manage billing." } as const;
  const ids = (data as { stripe_customer_id: string | null; stripe_subscription_id: string | null }[])[0];
  if (!ids) return { error: "Not found." } as const;
  const log = (action: string, detail: string) => supabase.rpc("admin_log", { bid, p_action: action, p_detail: detail });
  // Write the new subscription state straight away (the webhook will say the same thing a moment later).
  const save = async (sub: Sub) => { await adminClient()?.from("businesses").update(await subscriptionUpdate(sub)).eq("id", bid).neq("billing_status", "comped"); };
  const done = () => { revalidatePath(`/support/${bid}`); revalidatePath("/support", "layout"); };
  return { ids, log, save, done } as const;
}

const reasonOf = (fd: FormData) => String(fd.get("reason") ?? "").trim().slice(0, 300);
const fail = (e: unknown) => ({ error: String(e).replace(/^Error: /, "").slice(0, 200) });

export async function supportChangePlan(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const plan = String(fd.get("plan")) as PlanKey, interval = String(fd.get("interval")) as Interval, reason = reasonOf(fd);
  if (!(plan in PLANS) || !["month", "year"].includes(interval)) return { error: "Choose a plan." };
  if (reason.length < 3) return { error: "Give a reason. It goes in the firm's log." };
  const c = await billing(bid);
  if ("error" in c) return c;
  if (!c.ids.stripe_subscription_id) return { error: "They don't have a Stripe subscription yet. They need to choose a plan on their Billing page first." };
  try {
    const sub = await stripe<Sub>("GET", `subscriptions/${c.ids.stripe_subscription_id}`);
    if (sub.status === "canceled") return { error: "This subscription has ended. They need to subscribe again from their Billing page." };
    const price = await livePrice(plan, interval);
    if (!price) return { error: "That price isn't set up in Stripe." };
    const updated = await stripe<Sub>("POST", `subscriptions/${sub.id}`, { items: { 0: { id: sub.items.data[0].id, price } }, proration_behavior: "create_prorations" });
    await c.save(updated);
    await c.log("Plan changed by support", `${PLANS[plan].name}, ${interval === "year" ? "yearly" : "monthly"}. ${reason}`);
  } catch (e) { return fail(e); }
  c.done();
  return { ok: `Changed to ${PLANS[plan].name} (${interval === "year" ? "yearly" : "monthly"}). The price difference is added to or taken off their next invoice.` };
}

export async function supportCancel(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const now = fd.get("when") === "now", reason = reasonOf(fd);
  if (reason.length < 3) return { error: "Give a reason. It goes in the firm's log." };
  const c = await billing(bid);
  if ("error" in c) return c;
  if (!c.ids.stripe_subscription_id) return { error: "No Stripe subscription to cancel." };
  try {
    const sub = now
      ? await stripe<Sub>("DELETE", `subscriptions/${c.ids.stripe_subscription_id}`)
      : await stripe<Sub>("POST", `subscriptions/${c.ids.stripe_subscription_id}`, { cancel_at_period_end: true });
    await c.save(sub);
    await c.log(now ? "Subscription cancelled now by support" : "Subscription set to cancel at period end", reason);
  } catch (e) { return fail(e); }
  c.done();
  return { ok: now ? "Cancelled. The account is read-only now; nothing is refunded automatically." : "Set to cancel at the end of the paid period. They keep full access until then." };
}

export async function supportResume(bid: string, _: SupportState): Promise<SupportState> {
  const c = await billing(bid);
  if ("error" in c) return c;
  if (!c.ids.stripe_subscription_id) return { error: "No Stripe subscription." };
  try {
    const sub = await stripe<Sub>("GET", `subscriptions/${c.ids.stripe_subscription_id}`);
    if (sub.status === "canceled") return { error: "This subscription has already ended, so it can't be restarted here. They subscribe again from their Billing page (their data is still there)." };
    const updated = await stripe<Sub>("POST", `subscriptions/${sub.id}`, { cancel_at_period_end: false, pause_collection: "" });
    await c.save(updated);
    await c.log("Subscription reactivated by support", sub.pause_collection ? "Payments resumed" : "Cancellation withdrawn");
  } catch (e) { return fail(e); }
  c.done();
  return { ok: "Reactivated. They'll be billed as normal on their next renewal date." };
}

export async function supportPause(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const reason = reasonOf(fd);
  if (reason.length < 3) return { error: "Give a reason. It goes in the firm's log." };
  const c = await billing(bid);
  if ("error" in c) return c;
  if (!c.ids.stripe_subscription_id) return { error: "No Stripe subscription." };
  try {
    const sub = await stripe<Sub>("POST", `subscriptions/${c.ids.stripe_subscription_id}`, { pause_collection: { behavior: "void" } });
    await c.save(sub);
    await c.log("Payments paused by support", reason);
  } catch (e) { return fail(e); }
  c.done();
  return { ok: "Payments paused. They keep access; no invoices are charged until you reactivate." };
}

/** Refund one payment, in full or part. The charge must belong to this firm's Stripe customer. */
export async function supportRefund(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const charge = String(fd.get("charge") ?? ""), reason = reasonOf(fd);
  const pounds = String(fd.get("amount") ?? "").replace(/[£,\s]/g, "");
  if (!/^ch_[A-Za-z0-9]+$/.test(charge)) return { error: "Choose a payment." };
  if (pounds && !/^\d+(\.\d{1,2})?$/.test(pounds)) return { error: "Amount must be in pounds, like 29.99." };
  if (reason.length < 3) return { error: "Give a reason. It goes in the firm's log." };
  const c = await billing(bid);
  if ("error" in c) return c;
  try {
    const ch = await stripe<{ customer: string; amount: number; amount_refunded: number }>("GET", `charges/${charge}`);
    if (ch.customer !== c.ids.stripe_customer_id) return { error: "That payment isn't from this firm." };
    const left = ch.amount - ch.amount_refunded;
    const pence = pounds ? Math.round(Number(pounds) * 100) : left;
    if (pence < 1 || pence > left) return { error: `You can refund up to £${(left / 100).toFixed(2)}.` };
    await stripe("POST", "refunds", { charge, amount: pence, reason: "requested_by_customer" });
    await c.log("Refund issued by support", `£${(pence / 100).toFixed(2)}${pence === left && ch.amount_refunded === 0 ? " (full)" : ""}. ${reason}`);
    c.done();
    return { ok: `Refunded £${(pence / 100).toFixed(2)}.${pence === ch.amount ? " A full refund ends their plan straight away (as the terms say)." : ""} It reaches their card in 5 to 10 days.` };
  } catch (e) { return fail(e); }
}

/** Try a failed invoice again now. */
export async function supportRetry(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const invoice = String(fd.get("invoice") ?? "");
  if (!/^in_[A-Za-z0-9]+$/.test(invoice)) return { error: "Choose an invoice." };
  const c = await billing(bid);
  if ("error" in c) return c;
  try {
    const inv = await stripe<{ customer: string; status: string }>("GET", `invoices/${invoice}`);
    if (inv.customer !== c.ids.stripe_customer_id) return { error: "That invoice isn't from this firm." };
    if (inv.status !== "open") return { error: "Only unpaid invoices can be retried." };
    const paid = await stripe<{ status: string }>("POST", `invoices/${invoice}/pay`);
    await c.log("Payment retried by support", paid.status === "paid" ? "Paid" : `Still ${paid.status}`);
    c.done();
    return paid.status === "paid" ? { ok: "Payment went through." } : { error: "Stripe tried again but the payment didn't go through." };
  } catch (e) { c.done(); return fail(e); }
}

/** Internal note: support staff only, never shown to the firm. */
export async function addSupportNote(bid: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const body = String(fd.get("body") ?? "").trim();
  if (!isUuid(bid)) return { error: "Not found." };
  if (!body) return { error: "Write a note first." };
  if (body.length > 2000) return { error: "Keep notes under 2,000 characters." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { error } = await supabase.from("support_notes").insert({ business_id: bid, body, author: user?.id });
  if (error) return { error: "Couldn't save the note." };
  revalidatePath(`/support/${bid}`);
  return { ok: "Note added." };
}
