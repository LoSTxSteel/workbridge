"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type SupportState = { ok?: string; error?: string } | undefined;
export type Member = { user_id: string; full_name: string | null; role: string; email: string; confirmed: boolean; last_sign_in_at: string | null; two_factor: boolean; other_firms: number };

/** The database decides who is support (platform admin with 2FA). Also confirms the login belongs to this firm. */
async function checked(bid: string, userId?: string) {
  if (!isUuid(bid) || (userId !== undefined && !isUuid(userId))) return { error: "Not found." } as const;
  const supabase = await createClient();
  const { data: access } = await supabase.rpc("my_support_access");
  if (!access?.logins) return { error: "Your support level can't fix logins." } as const;
  const { data, error } = await supabase.rpc("admin_firm_detail", { bid });
  if (error || !data) return { error: "Only Worksbridge support can do this." } as const;
  const member = userId ? (data.members as Member[]).find((m) => m.user_id === userId) : undefined;
  if (userId && !member) return { error: "That login isn't part of this firm." } as const;
  const admin = adminClient();
  if (!admin) return { error: "Not available on the server right now." } as const;
  const log = (action: string, detail: string) => supabase.rpc("admin_log", { bid, p_action: action, p_detail: detail });
  return { supabase, admin, member, log } as const;
}

const why = (fd: FormData) => String(fd.get("reason") ?? "").trim().slice(0, 300);

/** Lost phone: removes their 2-step verification. You must say how you checked it's really them. */
export async function supportResetTwoFactor(bid: string, userId: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const reason = why(fd);
  if (reason.length < 10) return { error: "Say how you checked it's really them (at least a few words)." };
  const c = await checked(bid, userId);
  if ("error" in c) return { error: c.error };
  const { data } = await c.admin.auth.admin.mfa.listFactors({ userId });
  for (const f of data?.factors ?? []) await c.admin.auth.admin.mfa.deleteFactor({ userId, id: f.id });
  await c.log("Two-step verification reset", `${c.member!.email}. Checked by: ${reason}`);
  revalidatePath(`/support/${bid}`);
  return { ok: "Done. They can log in with their password and turn 2-step verification on again from Account & security." };
}

/** Sends a password reset link, or the confirm-your-email link again if they never confirmed. */
export async function supportSendLoginEmail(bid: string, userId: string, _: SupportState): Promise<SupportState> {
  const c = await checked(bid, userId);
  if ("error" in c) return { error: c.error };
  const site = process.env.URL ?? `https://${(await headers()).get("host")}`;
  const m = c.member!;
  const { error } = m.confirmed
    ? await c.admin.auth.resetPasswordForEmail(m.email, { redirectTo: `${site}/auth/confirm?next=/reset-password` })
    : await c.admin.auth.resend({ type: "signup", email: m.email, options: { emailRedirectTo: `${site}/auth/confirm` } });
  if (error) return { error: /rate limit/i.test(error.message) ? "Too many emails sent recently. Try again in an hour." : "Couldn't send the email." };
  await c.log(m.confirmed ? "Password reset email sent" : "Confirmation email re-sent", m.email);
  revalidatePath(`/support/${bid}`);
  return { ok: m.confirmed ? `Password reset link sent to ${m.email}.` : `Confirmation link sent again to ${m.email}.` };
}

/** Moves a login to a new email address (e.g. they left their old email provider). */
export async function supportChangeEmail(bid: string, userId: string, _: SupportState, fd: FormData): Promise<SupportState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const reason = why(fd);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "That email doesn't look right." };
  if (reason.length < 10) return { error: "Say how you checked it's really them (at least a few words)." };
  const c = await checked(bid, userId);
  if ("error" in c) return { error: c.error };
  if (c.member!.other_firms > 0) return { error: "This login is also used by another firm, so its email can't be changed from here." };
  const { error } = await c.admin.auth.admin.updateUserById(userId, { email, email_confirm: true });
  if (error) return { error: /already|exists|registered/i.test(error.message) ? "Another account already uses that email." : "Couldn't change the email." };
  await c.log("Login email changed", `${c.member!.email} → ${email}. Checked by: ${reason}`);
  revalidatePath(`/support/${bid}`);
  return { ok: `Login email changed to ${email}. They log in with the new email and their same password.` };
}

/** Suspend locks everyone in the firm out straight away. Reactivate lets them back in. */
export async function supportSetStatus(bid: string, suspend: boolean, _: SupportState, fd: FormData): Promise<SupportState> {
  const reason = why(fd);
  if (!isUuid(bid)) return { error: "Not found." };
  if (reason.length < 3) return { error: "Give a reason. It's kept in the firm's support log." };
  const { error } = await (await createClient()).rpc("admin_set_status", { bid, suspend, reason });
  if (error) return { error: "Couldn't change it. Only Worksbridge support can do this." };
  revalidatePath(`/support/${bid}`);
  revalidatePath("/support");
  return { ok: suspend ? "Suspended. Nobody in this firm can use Worksbridge until you reactivate it." : "Reactivated. They can log in again." };
}
