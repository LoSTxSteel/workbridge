"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

export type SettingsState = { error?: string; ok?: string } | undefined;

const LIMITS: Record<string, number> = { name: 120, address: 500, phone: 50, email: 200, vat_number: 30, company_number: 30, bank_details: 500 };

export async function saveBusiness(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me!.member!.role)) return { error: "Only owners and admins can change business details." };
  const row: Record<string, string | number | null> = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    const v = String(fd.get(key) ?? "").trim();
    if (v.length > max) return { error: `${key.replace("_", " ")} is too long.` };
    row[key] = v || null;
  }
  if (!row.name || String(row.name).length < 2) return { error: "Please enter your business name." };
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.email))) return { error: "Please enter a valid email address." };
  const terms = Number(fd.get("payment_terms_days"));
  if (!Number.isInteger(terms) || terms < 0 || terms > 365) return { error: "Payment terms must be between 0 and 365 days." };
  row.payment_terms_days = terms;

  const supabase = await createClient();
  const { data, error } = await supabase.from("businesses").update(row).eq("id", business.id).select("id");
  revalidatePath("/", "layout");
  return error || !data?.length ? { error: "Couldn't save. Please try again." } : { ok: "Saved." };
}
