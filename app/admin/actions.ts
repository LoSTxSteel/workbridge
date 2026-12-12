"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const ALLOWED = ["active", "rejected", "suspended"];

// The database itself checks the caller is a Workbridge admin; this just passes the decision on.
export async function reviewBusiness(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  const status = String(fd.get("status") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id) || !ALLOWED.includes(status)) return;
  const supabase = await createClient();
  await supabase.rpc("review_business", { bid: id, new_status: status });
  revalidatePath("/admin");
}

export async function setComplimentary(fd: FormData) {
  const id = String(fd.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const supabase = await createClient();
  await supabase.rpc("set_complimentary", { bid: id, comped: fd.get("comped") === "1" });
  revalidatePath("/admin");
}

export type AdminEditState = { error?: string; ok?: string } | undefined;

/** Correct a business's details or extend its trial. The database re-checks the caller is a Workbridge admin. */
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
  revalidatePath("/admin");
  return { ok: "Saved." };
}
