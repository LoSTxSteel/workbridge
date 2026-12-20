import { notFound } from "next/navigation";
import type { Tone } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";

export type Firm = {
  id: string; name: string; status: "pending" | "active" | "rejected" | "suspended"; created_at: string; reviewed_at: string | null;
  owner_name: string | null; owner_email: string | null; owner_email_confirmed: boolean; plan: string; billing_status: string;
  trial_ends_at: string | null; email: string | null; phone: string | null; address: string | null; company_number: string | null;
  vat_number: string | null; member_count: number; current_period_end: string | null; last_login: string | null; owner_marketing: boolean;
};
export type Activity = { at: string; business_id?: string; business_name?: string; kind: "support" | "firm" | "note"; action: string; detail: string | null; by_name: string };

/** Every firm, for support staff only (the database refuses anyone else). */
export async function loadFirms(): Promise<Firm[]> {
  const { data, error } = await (await createClient()).rpc("businesses_for_review");
  if (error) notFound();
  return (data ?? []) as Firm[];
}

export async function loadActivity(lim = 100): Promise<Activity[]> {
  const { data } = await (await createClient()).rpc("support_recent_activity", { lim });
  return (data ?? []) as Activity[];
}

const DAY = 86_400_000;
export const daysSince = (d: string | null) => (d ? Math.floor((Date.now() - new Date(d).getTime()) / DAY) : null);
export const quiet = (f: Firm) => f.status === "active" && (daysSince(f.last_login) ?? 999) >= 14;
export const overdue = (f: Firm) => ["past_due", "unpaid"].includes(f.billing_status);
export const onTrial = (f: Firm) => f.billing_status === "trialing" && f.status === "active";
/** Needs a person: waiting for review, a payment problem, or a trial ending within 3 days. */
export const needsAttention = (f: Firm) =>
  f.status === "pending" || overdue(f) || (onTrial(f) && !!f.trial_ends_at && new Date(f.trial_ends_at).getTime() - Date.now() < 3 * DAY);

export const STATUS: Record<Firm["status"], [string, Tone]> = { pending: ["Waiting for review", "amber"], active: ["Active", "green"], rejected: ["Rejected", "red"], suspended: ["Suspended", "grey"] };
export const BILLING: Record<string, [string, Tone]> = {
  trialing: ["Trial", "blue"], active: ["Paying", "green"], past_due: ["Payment overdue", "red"], unpaid: ["Unpaid", "red"],
  canceled: ["Cancelled", "grey"], comped: ["Complimentary", "blue"],
};
export const billingBadge = (s: string): [string, Tone] => BILLING[s] ?? [s.replace(/_/g, " "), "grey"];
export const planName = (p: string) => ({ starter: "Starter", professional: "Professional", business: "Business", trial: "Trial" } as Record<string, string>)[p] ?? p;

export const fmtDate = (d: string | null) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "–");
export const fmtWhen = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "never");
export const ago = (d: string | null) => {
  const n = daysSince(d);
  return n === null ? "Never" : n === 0 ? "Today" : n === 1 ? "Yesterday" : n < 30 ? `${n} days ago` : fmtDate(d);
};

export { field } from "./styles";
