import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { sendAlert } from "@/lib/alert";
import { billingStatusFor, isFullRefund, planForPrice, planForStripePrice, stripe, verifyStripeSignature } from "@/lib/stripe";

type Sub = { id: string; customer: string; status: string; metadata?: { business_id?: string }; current_period_end?: number; items: { data: { price: { id: string; product: string; recurring?: { interval: string } | null }; current_period_end?: number }[] } };

// Stripe tells us here when someone subscribes, changes plan, fails a payment or cancels.
// Every message is checked against the webhook secret before anything changes.
export async function POST(request: Request) {
  const raw = await request.text();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().replace(/^["']|["']$/g, ""); // stray spaces/quotes from pasting break the header
  // Server-only admin connection: this message comes from Stripe, not from a logged-in user.
  const db = serviceKey ? createClient(SUPABASE_URL, serviceKey, { auth: { persistSession: false } }) : null;
  // Short diagnostic note per message (no card or personal details).
  const log = async (outcome: string, event_type?: string, detail?: string) => {
    if (!db) return console.error("webhook: SUPABASE_SERVICE_ROLE_KEY not set", outcome, event_type);
    const { error } = await db.from("webhook_log").insert({ outcome, event_type, detail: detail?.slice(0, 500) });
    if (error) console.error("webhook: database rejected the service key or insert:", error.message, "|", outcome, event_type, detail);
  };
  const header = request.headers.get("stripe-signature");
  if (!verifyStripeSignature(raw, header, process.env.STRIPE_WEBHOOK_SECRET ?? "")) {
    if (header) await log("bad signature", undefined, `secret set: ${Boolean(process.env.STRIPE_WEBHOOK_SECRET)}, header present: ${Boolean(header)}, body starts: ${raw.slice(0, 60)}`);
    return new NextResponse("Invalid signature", { status: 400 });
  }
  if (!db) return new NextResponse("Not configured", { status: 500 });
  const event = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };

  async function apply(sub: Sub, businessId?: string) {
    const item = sub.items.data[0]?.price;
    const price = item?.id;
    const plan = item ? await planForStripePrice(item).catch(() => planForPrice(item.id)) : null;
    const status = billingStatusFor(sub.status);
    const periodEnd = sub.items.data[0]?.current_period_end ?? sub.current_period_end;
    const update: Record<string, unknown> = { stripe_customer_id: sub.customer, stripe_subscription_id: sub.id };
    if (plan) Object.assign(update, { plan: plan.plan, billing_interval: plan.interval });
    if (status) update.billing_status = status;
    if (periodEnd) update.current_period_end = new Date(periodEnd * 1000).toISOString();
    const id = businessId ?? sub.metadata?.business_id;
    const q = db!.from("businesses").update(update).neq("billing_status", "comped"); // never overwrite complimentary accounts
    const { data, error } = id ? await q.eq("id", id).select("id") : await q.eq("stripe_customer_id", sub.customer).select("id");
    if (error) throw new Error(error.message);
    if (!data?.length) {
      const note = `business ${id ?? "?"} customer ${sub.customer} status ${sub.status} price ${price}`;
      await log("no matching business", undefined, note);
      await sendAlert("Payment update matched no business", `Stripe sent an update the site couldn't link to a business:\n${note}\n\nCheck it in Stripe and the admin page.`);
    }
  }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as { client_reference_id?: string; subscription?: string };
      if (s.subscription && s.client_reference_id) await apply(await stripe<Sub>("GET", `subscriptions/${s.subscription}`), s.client_reference_id);
    } else if (event.type === "invoice.paid" || event.type === "invoice.payment_failed") {
      // Invoices name their subscription (newer API: under parent.subscription_details); the subscription carries our business id.
      const inv = event.data.object as { subscription?: string; parent?: { subscription_details?: { subscription?: string } } };
      const subId = inv.parent?.subscription_details?.subscription ?? inv.subscription;
      if (subId) await apply(await stripe<Sub>("GET", `subscriptions/${subId}`));
    } else if (event.type === "charge.refunded") {
      // Refund policy: a full refund ends the paid plan straight away, monthly or yearly. The account goes read-only
      // (data kept, downloadable). Cancelling in Stripe also stops any further charge.
      const ch = event.data.object as { customer?: string; amount?: number; amount_refunded?: number; refunded?: boolean };
      if (ch.customer && isFullRefund(ch)) {
        const { data: biz, error } = await db.from("businesses").select("id, stripe_subscription_id").eq("stripe_customer_id", ch.customer).neq("billing_status", "comped").maybeSingle();
        if (error) throw new Error(error.message);
        if (biz?.stripe_subscription_id) {
          const sub = await stripe<Sub>("GET", `subscriptions/${biz.stripe_subscription_id}`);
          await apply(sub.status === "canceled" ? sub : await stripe<Sub>("DELETE", `subscriptions/${sub.id}`), biz.id);
        } else if (biz) {
          await db.from("businesses").update({ billing_status: "canceled" }).eq("id", biz.id);
        }
        if (biz) await log("refund ended plan", event.type, `business ${biz.id}`);
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      await apply(event.data.object as unknown as Sub);
    }
  } catch (e) {
    await log("error", event.type, String(e));
    await sendAlert("Payment update failed", `Stripe sent ${event.type} but saving it failed:\n${String(e).slice(0, 500)}\n\nStripe will retry. Fix the cause, then resend the event from Stripe > Webhooks.`);
    console.error("webhook error:", event.type, String(e));
    return new NextResponse(`Error: ${String(e).slice(0, 200)}`, { status: 500 }); // Stripe will retry; message shows in Stripe's delivery log
  }
  await log("ok", event.type);
  return NextResponse.json({ received: true });
}

