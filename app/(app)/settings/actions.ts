"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember, inDemo } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";

export type SettingsState = { error?: string; ok?: string } | undefined;

// The business name isn't here: only Worksbridge support can change it (the database enforces this too).
const LIMITS: Record<string, number> = { address: 500, phone: 50, email: 200, vat_number: 30, company_number: 30, bank_details: 500 };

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
  if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(row.email))) return { error: "Please enter a valid email address." };
  const terms = Number(fd.get("payment_terms_days"));
  if (!Number.isInteger(terms) || terms < 0 || terms > 365) return { error: "Payment terms must be between 0 and 365 days." };
  row.payment_terms_days = terms;

  const supabase = await createClient();
  const { data, error } = await supabase.from("businesses").update(row).eq("id", business.id).select("id");
  revalidatePath("/", "layout");
  return error || !data?.length ? { error: "Couldn't save. Please try again." } : { ok: "Saved." };
}

/** Let Worksbridge support into this business for a few days (e.g. to import data), or switch it off. Logged. */
export async function setSupportAccess(fd: FormData) {
  const days = Number(fd.get("days"));
  const me = await getCurrentMember();
  const bid = me?.member?.business?.id;
  if (!bid || ![0, 7].includes(days) || (await inDemo())) return;
  await (await createClient()).rpc("set_support_access", { bid, days });
  revalidatePath("/settings");
}

const LOGO_BUCKET = "job-documents"; // the private documents bucket, under <business>/logo/

/** Upload or replace the logo printed on quotes and invoices. PNG or JPG only: those are what the PDF can embed. */
export async function uploadLogo(_: SettingsState, fd: FormData): Promise<SettingsState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me!.member!.role) || (await inDemo())) return { error: "Only owners and admins can change the logo." };
  const file = fd.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a PNG or JPG file." };
  if (file.size > 1_000_000) return { error: "That file is over 1 MB. Use a smaller image." };
  const head = new Uint8Array(await file.slice(0, 4).arrayBuffer());
  const png = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const jpg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  if (!png && !jpg) return { error: "The logo must be a PNG or JPG image." };
  const admin = adminClient();
  if (!admin) return { error: "Uploads aren't available right now." };
  const path = `${business.id}/logo/${Date.now()}.${png ? "png" : "jpg"}`;
  const up = await admin.storage.from(LOGO_BUCKET).upload(path, file, { contentType: png ? "image/png" : "image/jpeg" });
  if (up.error) return { error: "The upload failed. Please try again." };
  const supabase = await createClient();
  const { data: old } = await supabase.from("businesses").select("logo_path").eq("id", business.id).maybeSingle();
  const { data, error } = await supabase.from("businesses").update({ logo_path: path }).eq("id", business.id).select("id");
  if (error || !data?.length) {
    await admin.storage.from(LOGO_BUCKET).remove([path]);
    return { error: "Couldn't save the logo. Please try again." };
  }
  if (old?.logo_path) await admin.storage.from(LOGO_BUCKET).remove([old.logo_path]);
  revalidatePath("/settings");
  return { ok: "Logo saved. It will show on your quotes and invoices." };
}

export async function removeLogo() {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me!.member!.role) || (await inDemo())) return;
  const supabase = await createClient();
  const { data: old } = await supabase.from("businesses").select("logo_path").eq("id", business.id).maybeSingle();
  const { data } = await supabase.from("businesses").update({ logo_path: null }).eq("id", business.id).select("id");
  if (data?.length && old?.logo_path) await adminClient()?.storage.from(LOGO_BUCKET).remove([old.logo_path]);
  revalidatePath("/settings");
}

/** Turn automatic overdue reminders to customers on or off (owners and admins). */
export async function setAutoReminders(on: boolean) {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me!.member!.role) || (await inDemo())) return;
  await (await createClient()).from("businesses").update({ auto_reminders: on }).eq("id", business.id);
  revalidatePath("/settings");
}
