"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";

const ALLOWED = ["active", "rejected", "suspended"];

// The database itself checks the caller is a Worksbridge admin; this just passes the decision on.
export async function reviewBusiness(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ALLOWED.includes(status)) return;
  const supabase = await createClient();
  await supabase.rpc("review_business", { bid: id, new_status: status });
  revalidatePath("/support");
}

export async function setComplimentary(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("set_complimentary", { bid: id, comped: fd.get("comped") === "1" });
  revalidatePath("/support");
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
  revalidatePath("/support");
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
  revalidatePath("/support");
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
