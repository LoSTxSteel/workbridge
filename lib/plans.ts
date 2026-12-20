// Worksbridge subscription plans. Prices exclude VAT. Yearly = 10 x monthly (2 months free).
// The database enforces the same limits (staff numbers, quotes & invoices) — see the billing migration.

export type PlanKey = "starter" | "professional" | "business";
export type Interval = "month" | "year";

export const PLANS: Record<PlanKey, { name: string; monthly: number; yearly: number; staff: number | null; features: string[] }> = {
  starter: {
    name: "Starter",
    monthly: 14.99,
    yearly: 149.9,
    staff: 5,
    features: ["Up to 5 staff", "Jobs, customers and staff", "Plant hire and vehicles", "Finances and dashboard", "Automatic reminders", "Priority support"],
  },
  professional: {
    name: "Professional",
    monthly: 29.99,
    yearly: 299.9,
    staff: 20,
    features: ["Up to 20 staff", "Everything in Starter", "Quotes and invoices with PDFs", "Reports and job profitability", "Excel exports", "Priority support"],
  },
  business: {
    name: "Business",
    monthly: 44.99,
    yearly: 449.9,
    staff: 100,
    features: ["Up to 100 staff", "Everything in Professional", "Priority support"],
  },
};

/** £ amount for display: 29 stays 29, 14.9 shows 14.90. */
export const money = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

export const TRIAL_DAYS = 14;

/** More staff than the Business plan covers: priced individually. */
export const QUOTE_NOTE = "More than 100 staff? Email support@worksbridge.co.uk for a quote.";

export type Billing = { plan: string; billing_status: string; trial_ends_at: string | null; current_period_end?: string | null; billing_interval?: string | null };

/** Where a business stands: can it use Worksbridge, and what should we tell the owner? */
export function billingState(b: Billing, now = new Date()) {
  const trialLeft = b.trial_ends_at ? Math.ceil((new Date(b.trial_ends_at).getTime() - now.getTime()) / 86_400_000) : null;
  const inTrial = b.billing_status === "trialing" && trialLeft !== null && trialLeft > 0;
  const ok = ["active", "past_due", "comped"].includes(b.billing_status) || inTrial;
  const hasDocuments = b.billing_status === "comped" || ["trial", "professional", "business"].includes(b.plan);
  return { ok, inTrial, trialLeft: inTrial ? trialLeft : 0, pastDue: b.billing_status === "past_due", comped: b.billing_status === "comped", hasDocuments };
}
