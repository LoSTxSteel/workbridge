"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "./actions";

const CODE = /^\d{6}$/;
const safe = (next: string) => (next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/dashboard");

/** Step 1 of turning on 2FA: get a QR code for the authenticator app. */
export async function startTwoFactor(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }> {
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  // Clear any half-finished setup so a fresh one can start.
  for (const f of list?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: `Worksbridge ${Date.now()}`, issuer: "Worksbridge" });
  if (error || !data) return { error: "Couldn't start two-step verification. Please try again." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** Step 2: the first code from the app proves it's set up. */
export async function confirmTwoFactor(factorId: string, code: string): Promise<{ error?: string }> {
  if (!CODE.test(code.trim())) return { error: "Enter the 6-digit code from your app." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code: code.trim() });
  if (error) return { error: "That code didn't work. Codes change every 30 seconds, so try the newest one." };
  revalidatePath("/account");
  return {};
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
  redirect(safe(next));
}
