"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AccountState = { error?: string; ok?: string } | undefined;

export async function changePassword(_: AccountState, fd: FormData): Promise<AccountState> {
  const pw = String(fd.get("password") ?? "");
  if (pw.length < 8 || pw.length > 72) return { error: "Password must be 8–72 characters." };
  if (pw !== String(fd.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw });
  return error ? { error: "Couldn't change your password. Please log out and in again, then retry." } : { ok: "Password changed." };
}

/** Permanently deletes the business. The database checks the caller is the owner and the name matches exactly. */
export async function deleteBusiness(_: AccountState, fd: FormData): Promise<AccountState> {
  const name = String(fd.get("confirm_name") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_business", { confirm_name: name });
  if (error) return { error: "Not deleted: only the owner can do this, and the name must match exactly (including capitals)." };
  await supabase.auth.signOut();
  redirect("/login?deleted=1");
}
