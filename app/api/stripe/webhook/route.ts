import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { SUPABASE_URL } from "@/lib/supabase/config";
import { billingStatusFor, planForPrice, stripe, verifyStripeSignature } from "@/lib/stripe";

type Sub = { id: string; customer: string; status: string; metadata?: { business_id?: string }; current_period_end?: number; items: { data: { price: { id: string }; current_period_end?: number }[] } };

// Stripe tells us here when someone subscribes, changes plan, fails a payment or cancels.
// Every message is checked against the webhook secret before anything changes.
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyStripeSignature(raw, request.headers.get("stripe-signature"), process.env.STRIPE_WEBHOOK_SECRET ?? "")) {
    return new NextResponse("Invalid signature", { status: 400 });
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey) return new NextResponse("Not configured", { status: 500 });
  // Server-only admin connection: this message comes from Stripe, not from a logged-in user.
  const db = createClient(SUPABASE_URL, serviceKey, { auth: { persistSession: false } });
  const event = JSON.parse(raw) as { type: string; data: { object: Record<string, unknown> } };

  async function apply(sub: Sub, businessId?: string) {
    const price = sub.items.data[0]?.price.id;
    const plan = price ? planForPrice(price) : null;
    const status = billingStatusFor(sub.status);
    const periodEnd = sub.items.data[0]?.current_period_end ?? sub.current_period_end;
    const update: Record<string, unknown> = { stripe_customer_id: sub.customer, stripe_subscription_id: sub.id };
    if (plan) Object.assign(update, { plan: plan.plan, billing_interval: plan.interval });
    if (status) update.billing_status = status;
    if (periodEnd) update.current_period_end = new Date(periodEnd * 1000).toISOString();
    const id = businessId ?? sub.metadata?.business_id;
    const q = db.from("businesses").update(update).neq("billing_status", "comped"); // never overwrite complimentary accounts
    const { error } = id ? await q.eq("id", id) : await q.eq("stripe_customer_id", sub.customer);
    if (error) throw new Error(error.message);
  }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object as { client_reference_id?: string; subscription?: string };
      if (s.subscription && s.client_reference_id) await apply(await stripe<Sub>("GET", `subscriptions/${s.subscription}`), s.client_reference_id);
    } else if (event.type.startsWith("customer.subscription.")) {
      await apply(event.data.object as unknown as Sub);
    }
  } catch (e) {
    console.error("Stripe webhook failed", e);
    return new NextResponse("Error", { status: 500 }); // Stripe will retry
  }
  return NextResponse.json({ received: true });
}
