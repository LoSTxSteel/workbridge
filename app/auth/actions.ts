"use server";
import { adminClient } from "@/lib/supabase/admin";
import { linkReferral } from "@/lib/referrals";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sendAlert } from "@/lib/alert";
import { isPwned, passwordProblem, PWNED_MESSAGE } from "@/lib/password";
import { normaliseCompanyNumber } from "@/lib/companyNumber";

export type FormState = { error?: string; message?: string; values?: Record<string, string> } | undefined;

const ALREADY = "That email already has an account. Log in instead, or use Forgot password.";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const text = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
const password = (fd: FormData, name: string) => String(fd.get(name) ?? "");


// Supabase only sends people to addresses on its approved list, so a faked Host header can't redirect elsewhere.
async function siteUrl() {
  if (process.env.URL) return process.env.URL; // Netlify's main site address; never trust the visitor's Host header for links in emails
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
}

export async function signUp(ref: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const values = { full_name: text(fd, "full_name"), business_name: text(fd, "business_name"), company_number: text(fd, "company_number"), email: text(fd, "email").toLowerCase() };
  const pw = password(fd, "password");
  const soleTrader = fd.get("sole_trader") === "on";
  const companyNumber = soleTrader ? null : normaliseCompanyNumber(values.company_number);
  const error =
    !values.full_name || values.full_name.length > 120 ? "Please enter your name." :
    values.business_name.length < 2 || values.business_name.length > 120 ? "Please enter your business name (2–120 characters)." :
    !soleTrader && !companyNumber ? "Please enter your Companies House number (8 characters, like 01234567 or SC123456), or tick the box if you're a sole trader or partnership." :
    !EMAIL.test(values.email) ? "Please enter a valid email address." :
    fd.get("terms") !== "on" ? "Please tick the box to agree to the terms of service." :
    passwordProblem(pw, [values.email, values.full_name, values.business_name]);
  if (error) return { error, values };
  if (await isPwned(pw)) return { error: PWNED_MESSAGE, values };

  const supabase = await createClient();
  const { data: taken } = await supabase.rpc("business_name_taken", { p_name: values.business_name });
  if (taken) return { error: "A business with that name already has a Worksbridge account. Ask its owner to invite you, or contact support if it's yours.", values };
  const { data: numberTaken } = companyNumber ? await supabase.rpc("company_number_taken", { p_number: companyNumber }) : { data: false };
  if (numberTaken) return { error: "That company number already has a Worksbridge account. Ask its owner to invite you, or contact support if it's yours.", values };
  const now = new Date().toISOString();
  const { data, error: err } = await supabase.auth.signUp({
    email: values.email,
    password: pw,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/confirm`,
      // Kept on the login record: when they agreed to the terms, and whether they want marketing emails (PECR consent).
      data: { full_name: values.full_name, business_name: values.business_name, company_number: companyNumber, sole_trader: soleTrader, terms_accepted_at: now, marketing_opt_in: fd.get("marketing") === "on", marketing_opt_in_at: fd.get("marketing") === "on" ? now : null },
    },
  });
  if (err) return { error: err.code === "user_already_exists" ? ALREADY : err.code === "over_email_send_rate_limit" ? "Too many sign-ups right now. Please try again in an hour." : "We couldn't create your account. Please check your details and try again.", values };
  if (data.user && data.user.identities?.length === 0) return { error: ALREADY, values }; // Supabase's sign of an email that's already registered
  const db = adminClient();
  if (db && data.user) await linkReferral(db, data.user.id, ref); // the sign-up trigger has already made their business
  await sendAlert("New sign-up waiting for approval", `Business: ${values.business_name}\nCompany number: ${companyNumber ?? "none (sole trader or partnership)"}\nName: ${values.full_name}\nEmail: ${values.email}\n\nApprove or reject it at https://worksbridge.co.uk/admin`);
  if (data.session) redirect("/dashboard"); // email confirmation is switched off
  return { message: "Nearly there! We've emailed you a link to confirm your address. Once it's confirmed, our team will review your business account. You can log in at any time to check whether it's been approved." };
}

/** Staff joining their employer's business: same as sign-up, but no business is created. */
export async function joinTeam(_: FormState, fd: FormData): Promise<FormState> {
  const values = { full_name: text(fd, "full_name"), email: text(fd, "email").toLowerCase() };
  const pw = password(fd, "password");
  const error =
    !values.full_name || values.full_name.length > 120 ? "Please enter your name." :
    !EMAIL.test(values.email) ? "Please enter a valid email address." :
    passwordProblem(pw, [values.email, values.full_name]);
  if (error) return { error, values };
  if (await isPwned(pw)) return { error: PWNED_MESSAGE, values };
  const supabase = await createClient();
  const { data, error: err } = await supabase.auth.signUp({
    email: values.email,
    password: pw,
    options: { emailRedirectTo: `${await siteUrl()}/auth/confirm?next=/my-jobs`, data: { full_name: values.full_name } },
  });
  if (err) return { error: err.code === "user_already_exists" ? ALREADY : err.code === "over_email_send_rate_limit" ? "Too many sign-ups right now. Please try again in an hour." : "We couldn't create your account. Please check your details and try again.", values };
  if (data.user && data.user.identities?.length === 0) return { error: ALREADY, values }; // Supabase's sign of an email that's already registered
  return { message: "We've emailed you a link to confirm your address. Once confirmed, you'll be connected to your employer automatically and can log in." };
}

export async function logIn(_: FormState, fd: FormData): Promise<FormState> {
  const values = { email: text(fd, "email").toLowerCase() };
  if (!EMAIL.test(values.email)) return { error: "Please enter a valid email address.", values };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: values.email, password: password(fd, "password") });
  if (error) {
    return {
      error: error.code === "email_not_confirmed" ? "Please confirm your email first — check your inbox for our link." : "Email or password is incorrect.",
      values,
    };
  }
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  redirect(aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2" ? "/login/verify" : "/dashboard");
}

/** Worksbridge support sign-in: same as logging in, but only the support team gets through. */
export async function adminLogIn(_: FormState, fd: FormData): Promise<FormState> {
  const values = { email: text(fd, "email").toLowerCase() };
  if (!EMAIL.test(values.email)) return { error: "Please enter a valid email address.", values };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: values.email, password: password(fd, "password") });
  if (error) return { error: "Email or password is incorrect.", values };
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect("/login/verify?next=/support"); // support check happens on /support after the code
  const { error: notAdmin } = await supabase.rpc("businesses_for_review"); // the database decides who's an admin
  if (notAdmin) {
    // New support staff can't get in until they've turned on 2-step verification: send them to set it up.
    const { data: staff } = await supabase.rpc("am_support_staff");
    if (staff === true) redirect("/support/setup");
    await supabase.auth.signOut();
    return { error: "This account isn't in the Worksbridge support team.", values };
  }
  redirect("/support");
}

export async function forgotPassword(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email").toLowerCase();
  if (!EMAIL.test(email)) return { error: "Please enter a valid email address.", values: { email } };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await siteUrl()}/auth/confirm?next=/reset-password` });
  // Same reply whether or not the account exists, so nobody can use this form to check who has an account.
  return { message: "If that email has a Worksbridge account, we've sent a link to reset the password. Open it on this device." };
}

export async function updatePassword(_: FormState, fd: FormData): Promise<FormState> {
  const pw = password(fd, "password");
  const error = passwordProblem(pw) ?? (pw !== password(fd, "confirm") ? "The two passwords don't match." : undefined);
  if (error) return { error };
  if (await isPwned(pw)) return { error: PWNED_MESSAGE };
  const supabase = await createClient();
  const { error: err } = await supabase.auth.updateUser({ password: pw });
  if (err) return { error: "Your reset link has expired. Please request a new one from the login page." };
  const { data: staff } = await supabase.rpc("am_support_staff"); // invited support staff go to their own setup, not a business
  redirect(staff === true ? "/support/setup" : "/dashboard");
}

/** Starts the session from an invite link, then the new user picks a password. Supabase checks the tokens are genuine. */
export async function acceptInvite(accessToken: string, refreshToken: string): Promise<{ error?: string }> {
  if (typeof accessToken !== "string" || typeof refreshToken !== "string" || accessToken.length > 4000 || refreshToken.length > 200) return { error: "This link isn't valid." };
  const supabase = await createClient();
  const { error } = await supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  if (error) return { error: "This link has expired or was already used." };
  redirect("/welcome");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
