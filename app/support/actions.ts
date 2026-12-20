"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";

const ALLOWED = ["active", "rejected", "suspended"];

// The database itself checks the caller is support with billing permission; this just passes the decision on.
export async function reviewBusiness(id: string, status: string, _: AdminEditState): Promise<AdminEditState> {
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ALLOWED.includes(status)) return { error: "Not found." };
  const { error } = await (await createClient()).rpc("review_business", { bid: id, new_status: status });
  if (error) return { error: "Your support level can't do that." };
  revalidatePath("/support", "layout");
  return { ok: status === "active" ? "Approved. They can use Worksbridge now." : "Rejected." };
}

export async function setComplimentary(id: string, comped: boolean, _: AdminEditState): Promise<AdminEditState> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Not found." };
  const { error } = await (await createClient()).rpc("set_complimentary", { bid: id, comped });
  if (error) return { error: "Your support level can't do that." };
  revalidatePath("/support", "layout");
  return { ok: comped ? "Free access given." : "Free access removed. They're back on their normal plan or trial." };
}

export type AdminEditState = { error?: string; ok?: string } | undefined;

/** Correct a business's details or extend its trial. The database re-checks the caller is a Worksbridge admin. */
export async function adminUpdateBusiness(id: string, _: AdminEditState, fd: FormData): Promise<AdminEditState> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: "Not found." };
  const t = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const email = t("email", 200);
  const trial = t("trial_ends", 10);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "That email doesn't look right." };
  if (trial && !/^\d{4}-\d{2}-\d{2}$/.test(trial)) return { error: "Trial end must be a date." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_business", {
    bid: id, p_name: t("name", 120), p_email: email, p_phone: t("phone", 50), p_address: t("address", 500),
    p_company_number: t("company_number", 30), p_vat_number: t("vat_number", 30), p_trial_ends: trial || null,
  });
  if (error) return { error: error.message.includes("required") ? error.message : "Couldn't save. Check the details and try again." };
  revalidatePath("/support", "layout");
  return { ok: "Saved." };
}

/** Gives free days: a paying business's next payment moves back (in Stripe too); anyone else gets a longer trial. */
export async function adminAddDays(id: string, _: AdminEditState, fd: FormData): Promise<AdminEditState> {
  const days = Number(fd.getAll("days").pop()); // a quick +7/+14/+30 button sends its value last
  if (!/^[0-9a-f-]{36}$/i.test(id) || !Number.isInteger(days) || days < 1 || days > 365) return { error: "Enter a number of days from 1 to 365." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_add_days", { bid: id, days });
  if (error) return { error: error.message.includes("Days must") ? error.message : "Couldn't add days." };
  const row = (data as { subscription_id: string | null; new_end: string }[])[0];
  const until = new Date(row.new_end).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  revalidatePath("/support", "layout");
  if (row.subscription_id) {
    try {
      // A trial on an existing subscription = free time with no charge; billing restarts on that date.
      await stripe("POST", `subscriptions/${row.subscription_id}`, { trial_end: Math.floor(new Date(row.new_end).getTime() / 1000), proration_behavior: "none" });
    } catch {
      return { error: `Saved here, but Stripe didn't accept it, so they may still be charged on the old date. Check the subscription in Stripe.` };
    }
    return { ok: `Added ${days} free days. Their next payment is now ${until}.` };
  }
  return { ok: `Added ${days} days. Free access now runs until ${until}.` };
}
