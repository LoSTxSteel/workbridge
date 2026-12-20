// Minimal Stripe client using Stripe's web API directly (no extra package).
// Needs these environment variables on Netlify (never in the code):
//   STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET,
//   STRIPE_PRICE_STARTER_MONTH, STRIPE_PRICE_STARTER_YEAR, STRIPE_PRICE_PROFESSIONAL_MONTH,
//   STRIPE_PRICE_PROFESSIONAL_YEAR, STRIPE_PRICE_BUSINESS_MONTH, STRIPE_PRICE_BUSINESS_YEAR
// Optional: STRIPE_BACS=1 (offer UK Direct Debit once Stripe has enabled it), STRIPE_VAT_RATE_ID (a 20% UK VAT tax rate).
import { createHmac, timingSafeEqual } from "node:crypto";
import type { Interval, PlanKey } from "./plans";

export const stripeReady = () => Boolean(process.env.STRIPE_SECRET_KEY);

// Stripe price IDs aren't secret. These are the current ones; an environment variable with the same name overrides
// them (e.g. when switching from test mode to live mode, which has different IDs).
const DEFAULT_PRICES: Record<string, string> = {
  STRIPE_PRICE_STARTER_MONTH: "price_1UmWm0Rp9Mnmd0Bd1JzZMd1z",
  STRIPE_PRICE_STARTER_YEAR: "price_1UmWofRp9Mnmd0BdbZuT5fSQ",
  STRIPE_PRICE_PROFESSIONAL_MONTH: "price_1UmWmyRp9Mnmd0BdeLDjdw5I",
  STRIPE_PRICE_PROFESSIONAL_YEAR: "price_1UmWpCRp9Mnmd0BdCGEiRfZM",
  STRIPE_PRICE_BUSINESS_MONTH: "price_1UmWnzRp9Mnmd0BdXDrzN4zQ",
  STRIPE_PRICE_BUSINESS_YEAR: "price_1UmWphRp9Mnmd0Bdj4EoUeBj",
};

export function priceId(plan: PlanKey, interval: Interval) {
  const name = `STRIPE_PRICE_${plan.toUpperCase()}_${interval.toUpperCase()}`;
  return process.env[name] ?? DEFAULT_PRICES[name] ?? null;
}

// Prices that were replaced but still have paying subscribers on them.
const OLD_PRICES: Record<string, { plan: PlanKey; interval: Interval }> = {};

/** Which plan and interval a Stripe price belongs to. */
export function planForPrice(price: string): { plan: PlanKey; interval: Interval } | null {
  if (OLD_PRICES[price]) return OLD_PRICES[price];
  for (const plan of ["starter", "professional", "business"] as PlanKey[]) {
    for (const interval of ["month", "year"] as Interval[]) if (priceId(plan, interval) === price) return { plan, interval };
  }
  return null;
}

const productOf = new Map<string, string>();
async function priceProduct(id: string) {
  if (!productOf.has(id)) productOf.set(id, (await stripe<{ product: string }>("GET", `prices/${id}`)).product);
  return productOf.get(id)!;
}

/** The plan's live price. Editing an amount in Stripe archives the old price and makes a new one,
 *  so if the configured one is archived, use the product's active price for that interval instead. */
export async function livePrice(plan: PlanKey, interval: Interval): Promise<string | null> {
  const id = priceId(plan, interval);
  if (!id) return null;
  const p = await stripe<{ active: boolean; product: string }>("GET", `prices/${id}`);
  if (p.active) return id;
  const list = await stripe<{ data: { id: string; recurring: { interval: string } | null }[] }>("GET", "prices", { product: p.product, active: "true", type: "recurring", limit: 100 });
  return list.data.find((x) => x.recurring?.interval === interval)?.id ?? null;
}

/** Like planForPrice, but also recognises a new price made by editing one of ours in Stripe (same product). */
export async function planForStripePrice(price: { id: string; product: string; recurring?: { interval: string } | null }) {
  const known = planForPrice(price.id);
  if (known) return known;
  const interval = price.recurring?.interval;
  if (interval !== "month" && interval !== "year") return null;
  for (const plan of ["starter", "professional", "business"] as PlanKey[]) {
    for (const i of ["month", "year"] as Interval[]) {
      const id = priceId(plan, i);
      if (id && (await priceProduct(id).catch(() => null)) === price.product) return { plan, interval: interval as Interval };
    }
  }
  return null;
}

/** Turns nested params into Stripe's form format: { a: { b: 1 } } -> "a[b]=1". */
export function formEncode(obj: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) => {
    const key = prefix ? `${prefix}[${k}]` : k;
    if (v === undefined || v === null) return [];
    if (typeof v === "object") return formEncode(v as Record<string, unknown>, key);
    return [`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`];
  });
}

export async function stripe<T = Record<string, unknown>>(method: "GET" | "POST" | "DELETE", path: string, params?: Record<string, unknown>): Promise<T> {
  const body = params ? formEncode(params).join("&") : undefined;
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`, {
    method,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2025-03-31.basil" },
    body: method === "POST" ? body : undefined,
    cache: "no-store",
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`Stripe: ${json?.error?.message ?? res.status}`);
  return json as T;
}

/**
 * Checks a webhook really came from Stripe: an HMAC-SHA256 of "timestamp.body" with the webhook secret,
 * compared in constant time, and no older than 5 minutes (so old messages can't be replayed).
 */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.split("=") as [string, string]);
  const t = parts.find(([k]) => k === "t")?.[1];
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !/^\d+$/.test(t) || !signatures.length || Math.abs(nowSeconds - Number(t)) > 300) return false;
  const expected = Buffer.from(createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex"));
  return signatures.some((s) => {
    const given = Buffer.from(s);
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

/** Stripe subscription status -> Worksbridge billing status. null = leave as it is. */
/** A refund of the whole payment ends the paid plan (refund policy). Part refunds, like an upgrade's difference, don't. */
export function isFullRefund(charge: { amount?: number; amount_refunded?: number; refunded?: boolean }): boolean {
  return charge.refunded === true || (!!charge.amount && (charge.amount_refunded ?? 0) >= charge.amount);
}

export function billingStatusFor(stripeStatus: string): string | null {
  if (stripeStatus === "active" || stripeStatus === "trialing") return "active";
  if (stripeStatus === "past_due" || stripeStatus === "unpaid") return "past_due";
  if (stripeStatus === "canceled" || stripeStatus === "incomplete_expired") return "canceled";
  return null; // incomplete (e.g. Direct Debit still clearing): keep the trial running meanwhile
}

export type Sub = { id: string; customer: string; status: string; cancel_at_period_end?: boolean; pause_collection?: { behavior: string } | null; metadata?: { business_id?: string }; current_period_end?: number; items: { data: { id: string; price: { id: string; product: string; recurring?: { interval: string } | null }; current_period_end?: number }[] } };

/** The businesses-table columns a Stripe subscription implies (plan, interval, status, renewal date). */
export async function subscriptionUpdate(sub: Sub): Promise<Record<string, unknown>> {
  const item = sub.items.data[0]?.price;
  const plan = item ? await planForStripePrice(item).catch(() => planForPrice(item.id)) : null;
  const status = billingStatusFor(sub.status);
  const periodEnd = sub.items.data[0]?.current_period_end ?? sub.current_period_end;
  const update: Record<string, unknown> = { stripe_customer_id: sub.customer, stripe_subscription_id: sub.id };
  if (plan) Object.assign(update, { plan: plan.plan, billing_interval: plan.interval });
  if (status) update.billing_status = status;
  if (periodEnd) update.current_period_end = new Date(periodEnd * 1000).toISOString();
  return update;
}
