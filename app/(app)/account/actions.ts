"use server";

import { cookies } from "next/headers";
import { isPwned, passwordProblem, PWNED_MESSAGE } from "@/lib/password";
import { redirect } from "next/navigation";
import { DEVICE_COOKIE, TRUST_COOKIE } from "@/lib/trust";
import { createClient, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";

export type AccountState = { error?: string; ok?: string } | undefined;

export async function changePassword(_: AccountState, fd: FormData): Promise<AccountState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const pw = String(fd.get("password") ?? "");
  const weak = passwordProblem(pw);
  if (weak) return { error: weak };
  if (pw !== String(fd.get("confirm") ?? "")) return { error: "The two passwords don't match." };
  if (await isPwned(pw)) return { error: PWNED_MESSAGE };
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

/** Ends every login of this person, on every device. The database stops trusting those logins at once. */
export async function logOutEverywhere() {
  const supabase = await createClient();
  if (await inDemo()) { await supabase.auth.signOut({ scope: "local" }); redirect("/"); } // never log out every demo visitor
  await supabase.rpc("forget_my_devices"); // remembered devices must enter the 2FA code again
  await supabase.auth.signOut({ scope: "global" });
  (await cookies()).delete(DEVICE_COOKIE);
  (await cookies()).delete(TRUST_COOKIE); // this device must enter the 2FA code again too
  redirect("/login?loggedout=all");
}

/** Owner or admin: ends every login of everyone in the business. The database checks the role. */
export async function logOutTeam() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("log_out_team");
  if (error) redirect("/account?logout=failed");
  await supabase.auth.signOut({ scope: "local" }); // our own login is already gone; this clears the cookies
  (await cookies()).delete(DEVICE_COOKIE);
  (await cookies()).delete(TRUST_COOKIE);
  redirect("/login?loggedout=all");
}
