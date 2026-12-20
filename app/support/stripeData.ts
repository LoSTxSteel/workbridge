// Read-only Stripe lookups for the support console. Only amounts, dates, statuses and the last 4 card digits ever leave Stripe.
import { stripe, stripeReady } from "@/lib/stripe";

export type Invoice = { id: string; number: string | null; customer: string; status: string; total: number; amount_paid: number; amount_due: number; created: number; attempt_count: number; next_payment_attempt: number | null; hosted_invoice_url: string | null };
export type Charge = { id: string; customer: string | null; amount: number; amount_refunded: number; status: "succeeded" | "pending" | "failed"; created: number; failure_message: string | null; receipt_url: string | null; description: string | null };

export async function listInvoices(params: Record<string, unknown>): Promise<Invoice[] | null> {
  if (!stripeReady()) return null;
  try { return (await stripe<{ data: Invoice[] }>("GET", "invoices", { limit: 24, ...params })).data; } catch { return null; }
}

/** Card payments (successful, pending and failed), newest first. */
export async function listCharges(params: Record<string, unknown>): Promise<Charge[] | null> {
  if (!stripeReady()) return null;
  try { return (await stripe<{ data: Charge[] }>("GET", "charges", { limit: 30, ...params })).data; } catch { return null; }
}

export type SubInfo = { status: string; cancel_at_period_end: boolean; paused: boolean; started: number; period_end: number | null; trial_end: number | null; amount: number | null; interval: string | null; card: string | null };

export async function subscriptionInfo(subId: string | null, customer: string | null): Promise<SubInfo | null> {
  if (!stripeReady() || !subId) return null;
  try {
    const s = await stripe<{ status: string; cancel_at_period_end: boolean; pause_collection: unknown; start_date: number; trial_end: number | null; current_period_end?: number;
      items: { data: { current_period_end?: number; price: { unit_amount: number | null; recurring: { interval: string } | null } }[] }; default_payment_method: { card?: { brand: string; last4: string; exp_month: number; exp_year: number } } | null }>(
      "GET", `subscriptions/${subId}`, { expand: { 0: "default_payment_method" } });
    let card = s.default_payment_method?.card;
    if (!card && customer) {
      const c = await stripe<{ invoice_settings: { default_payment_method: { card?: typeof card } | null } }>("GET", `customers/${customer}`, { expand: { 0: "invoice_settings.default_payment_method" } }).catch(() => null);
      card = c?.invoice_settings.default_payment_method?.card ?? undefined;
    }
    const item = s.items.data[0];
    return {
      status: s.status, cancel_at_period_end: s.cancel_at_period_end, paused: !!s.pause_collection, started: s.start_date, trial_end: s.trial_end,
      period_end: item?.current_period_end ?? s.current_period_end ?? null, amount: item?.price.unit_amount ?? null, interval: item?.price.recurring?.interval ?? null,
      card: card ? `${card.brand.toUpperCase()} ending ${card.last4}, expires ${String(card.exp_month).padStart(2, "0")}/${String(card.exp_year).slice(-2)}` : null,
    };
  } catch { return null; }
}

export const gbp = (pence: number) => `£${(pence / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const unix = (s: number | null) => (s ? new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
export function chargeState(c: Charge): [string, "green" | "red" | "amber" | "grey" | "blue"] {
  if (c.status === "failed") return ["Failed", "red"];
  if (c.status === "pending") return ["Pending", "amber"];
  if (c.amount_refunded >= c.amount) return ["Refunded", "grey"];
  if (c.amount_refunded > 0) return ["Part refunded", "blue"];
  return ["Paid", "green"];
}

export function invoiceState(i: Invoice): [string, "green" | "red" | "amber" | "grey" | "blue"] {
  if (i.status === "paid") return [i.total === 0 ? "Free (£0)" : "Paid", "green"];
  if (i.status === "open") return i.attempt_count > 0 ? ["Payment failed", "red"] : ["Due", "amber"];
  if (i.status === "uncollectible") return ["Written off", "red"];
  if (i.status === "void") return ["Cancelled", "grey"];
  return [i.status, "grey"];
}
