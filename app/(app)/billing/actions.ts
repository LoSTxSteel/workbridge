"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Interval, PlanKey } from "@/lib/plans";
import { livePrice, stripe, stripeReady } from "@/lib/stripe";
import { createClient, getCurrentMember, inDemo } from "@/lib/supabase/server";

async function owner() {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || me!.member!.role !== "owner") return null;
  const supabase = await createClient();
  const { data } = await supabase.from("businesses").select("id, name, stripe_customer_id").eq("id", business.id).maybeSingle();
  return data ? { business: data as { id: string; name: string; stripe_customer_id: string | null }, email: me!.email } : null;
}

async function siteUrl() {
  if (process.env.URL) return process.env.URL; // Netlify's main site address; never trust the visitor's Host header for links in emails
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

/** Sends the owner to Stripe's secure payment page for the chosen plan. */
export async function startCheckout(plan: PlanKey, interval: Interval) {
  if (await inDemo()) redirect("/billing?error=unavailable");
  const o = await owner();
  if (!o || !stripeReady()) redirect("/billing?error=unavailable");
  const price = await livePrice(plan, interval).catch(() => null);
  if (!price) redirect("/billing?error=unavailable");
  const base = await siteUrl();
  const session = await stripe<{ url: string }>("POST", "checkout/sessions", {
    mode: "subscription",
    line_items: { 0: { price, quantity: 1 } },
    client_reference_id: o.business.id,
    ...(o.business.stripe_customer_id ? { customer: o.business.stripe_customer_id } : { customer_email: o.email }),
    metadata: { business_id: o.business.id },
    subscription_data: {
      metadata: { business_id: o.business.id },
      ...(process.env.STRIPE_VAT_RATE_ID ? { default_tax_rates: { 0: process.env.STRIPE_VAT_RATE_ID } } : {}),
    },
    // Card covers Apple Pay and Google Pay too. Direct Debit is added once Stripe has switched it on for the account.
    payment_method_types: { 0: "card", ...(process.env.STRIPE_BACS === "1" ? { 1: "bacs_debit" } : {}) },
    tax_id_collection: { enabled: true },
    billing_address_collection: "required",
    allow_promotion_codes: true,
    success_url: `${base}/billing?success=1`,
    cancel_url: `${base}/billing`,
  });
  redirect(session.url);
}

/** Stripe's own page for changing plan, updating the card or Direct Debit, downloading receipts or cancelling. */
export async function openPortal() {
  if (await inDemo()) redirect("/billing?error=unavailable");
  const o = await owner();
  if (!o?.business.stripe_customer_id || !stripeReady()) redirect("/billing?error=unavailable");
  const session = await stripe<{ url: string }>("POST", "billing_portal/sessions", { customer: o.business.stripe_customer_id, return_url: `${await siteUrl()}/billing` });
  redirect(session.url);
}
