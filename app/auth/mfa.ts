"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { DEVICE_COOKIE, TRUST_COOKIE, TRUST_DAYS, trustValue } from "@/lib/trust";
import { createClient, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { hashCode, makeBackupCodes } from "@/lib/backupCodes";
import type { FormState } from "./actions";

const CODE = /^\d{6}$/;
const safe = (next: string) => (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard");

/** Step 1 of turning on 2FA: get a QR code for the authenticator app. */
export async function startTwoFactor(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  // Clear any half-finished setup so a fresh one can start.
  for (const f of list?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Worksbridge ${Date.now()}`, issuer: "Worksbridge" });
  if (error || !data) return { error: "Couldn't start two-step verification. Please try again." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Step 2: the first code from the app proves it's set up. Returns 5 one-use backup codes, shown once. */
export async function confirmTwoFactor(factorId: string, code: string): Promise<{ error?: string; codes?: string[] }> {
  if (!CODE.test(code.trim())) return { error: "Enter the 6-digit code from your app." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error) return { error: "That code didn't work. Codes change every 30 seconds, so try the newest one." };
  const codes = await newBackupCodes();
  return codes ? { codes } : {};
}

/** Replaces the user's backup codes. Only stores hashes; the plain codes are shown once. */
async function newBackupCodes(): Promise<string[] | null> {
  const admin = adminClient();
  const { data } = await (await createClient()).auth.getUser();
  if (!admin || !data.user) return null;
  const codes = makeBackupCodes();
  await admin.from("mfa_backup_codes").delete().eq("user_id", data.user.id);
  const { error } = await admin.from("mfa_backup_codes").insert(codes.map((c) => ({ user_id: data.user.id, code_hash: hashCode(data.user.id, c) })));
  return error ? null : codes;
}

/** Lost phone at login: a backup code removes 2FA so they can get in, then they set it up again. */
export async function redeemBackupCode(_: FormState, fd: FormData): Promise<FormState> {
  const code = String(fd.get("backup") ?? "");
  if (code.replace(/[^a-z0-9]/gi, "").length !== 12) return { error: "Backup codes look like abcd-efgh-jkmn." };
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const admin = adminClient();
  if (!data.user || !admin) return { error: "Not available right now. Please contact support." };
  const userId = data.user.id;
  // Mark used and check in one step, so a code can only ever work once.
  const { data: hit } = await admin.from("mfa_backup_codes").update({ used_at: new Date().toISOString() })
    .eq("user_id", userId).eq("code_hash", hashCode(userId, code)).is("used_at", null).select("user_id");
  if (!hit?.length) return { error: "That backup code didn't work, or it's already been used." };
  const { data: f } = await admin.auth.admin.mfa.listFactors({ userId });
  for (const x of f?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId, id: x.id });
  await admin.from("mfa_backup_codes").delete().eq("user_id", userId);
  await supabase.auth.refreshSession();
  redirect("/account?backup=used");
}

/** Turn 2FA off. Only works in a session that already passed 2FA. */
export async function removeTwoFactor(factorId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.unenroll({ factorId });
  if (error) return { error: "Couldn't turn it off. Log out, log back in with your code, then try again." };
  revalidatePath("/account");
  return {};
}

/** The code step after the password at login. */
export async function verifyLoginCode(next: string, _: FormState, fd: FormData): Promise<FormState> {
  const code = String(fd.get("code") ?? "").replace(/\s/g, "");
  if (!CODE.test(code)) return { error: "Enter the 6-digit code from your authenticator app." };
  const supabase = await createClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp?.[0];
  if (!factor) redirect(safe(next));
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  if (error) return { error: "That code didn't work. Codes change every 30 seconds, so try the newest one." };
  const jar = await cookies();
  const { data: who } = await supabase.auth.getUser();
  if (fd.get("remember") === "on" && who.user) {
    const keep = { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/", maxAge: TRUST_DAYS * 86_400 };
    jar.set(TRUST_COOKIE, trustValue(who.user.id), keep);
    // Next logins on this device skip the code: the browser keeps a random token, the database only its hash.
    const token = randomBytes(32).toString("base64url");
    const { error: notSaved } = await supabase.rpc("trust_this_device", { p_hash: createHash("sha256").update(token).digest("hex") });
    if (!notSaved) jar.set(DEVICE_COOKIE, token, keep);
  } else {
    jar.delete(TRUST_COOKIE);
    jar.delete(DEVICE_COOKIE);
  }
  redirect(safe(next));
}
