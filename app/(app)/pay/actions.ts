"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { cleanBank } from "@/lib/pay";
import { preparePayImport } from "@/lib/payImport";
import { normaliseName } from "@/lib/importer";

export type PayImportState = { ok?: string; errors?: string[] } | undefined;

export type BankState = { error?: string; ok?: string; shown?: { account_name: string; sort_code: string; account_number: string } } | undefined;
export type PayState = { error?: string; ok?: string } | undefined;
export type AllBankState = { error?: string; rows?: { employee_id: string; account_name: string; sort_code: string; account_number: string }[] } | undefined;

type Db = Awaited<ReturnType<typeof createClient>>;

/** Bank details need a fresh 6-digit code, even on a remembered device. Passing it makes this session aal2. */
async function checkCode(supabase: Db, raw: FormDataEntryValue | null): Promise<string | null> {
  const code = String(raw ?? "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return "Enter the 6-digit code from your authenticator app.";
  const { data } = await supabase.auth.mfa.listFactors();
  const factor = data?.totp?.find((f) => f.status === "verified");
  if (!factor) return "Turn on two-step verification in Account & security first. Bank details need it.";
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
  return error ? "That code didn't work. Codes change every 30 seconds, so try the newest one." : null;
}

/** Staff pay: everyone's bank details at once, after one code. Each worker's view is logged. */
export async function revealAllBank(_: AllBankState, fd: FormData): Promise<AllBankState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business) return { error: "Not found." };
  const supabase = await createClient();
  const bad = await checkCode(supabase, fd.get("code"));
  if (bad) return { error: bad };
  const { data, error } = await supabase.rpc("reveal_all_bank_details", { bid: business.id });
  if (error) return { error: refused(error) };
  return { rows: (data ?? []) as NonNullable<AllBankState>["rows"] };
}

const refused = (e: { code?: string; message: string }) =>
  e.code === "22023" ? e.message : e.code === "42501" && e.message.includes("code") ? e.message : "You can't see or change these bank details.";

/** Show the full sort code and account number (logged). */
export async function revealBank(employeeId: string, _: BankState, fd: FormData): Promise<BankState> {
  if (!isUuid(employeeId)) return { error: "Not found." };
  const supabase = await createClient();
  const bad = await checkCode(supabase, fd.get("code"));
  if (bad) return { error: bad };
  const { data, error } = await supabase.rpc("reveal_bank_details", { emp: employeeId });
  if (error) return { error: refused(error) };
  const row = (data as { account_name: string; sort_code: string; account_number: string }[] | null)?.[0];
  if (!row) return { error: "No bank details saved yet." };
  revalidatePath("/", "layout"); // the access log changed
  return { shown: row };
}

/** Add or change bank details (logged), then tell the worker by email in case it wasn't them (payroll fraud). */
export async function saveBank(employeeId: string, _: BankState, fd: FormData): Promise<BankState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  if (!isUuid(employeeId)) return { error: "Not found." };
  const clean = cleanBank(String(fd.get("sort") ?? ""), String(fd.get("number") ?? ""));
  if ("error" in clean) return { error: clean.error };
  const name = String(fd.get("account_name") ?? "").trim();
  if (!name || name.length > 70) return { error: "Enter the name on the account." };
  const supabase = await createClient();
  const bad = await checkCode(supabase, fd.get("code"));
  if (bad) return { error: bad };
  const { error } = await supabase.rpc("set_bank_details", { emp: employeeId, p_name: name, p_sort: clean.sort, p_number: clean.number });
  if (error) return { error: refused(error) };
  await tellWorker(supabase, employeeId);
  revalidatePath("/", "layout");
  return { ok: "Bank details saved." };
}

export async function removeBank(employeeId: string, _: BankState, fd: FormData): Promise<BankState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  if (!isUuid(employeeId)) return { error: "Not found." };
  const supabase = await createClient();
  const bad = await checkCode(supabase, fd.get("code"));
  if (bad) return { error: bad };
  const { error } = await supabase.rpc("remove_bank_details", { emp: employeeId });
  if (error) return { error: refused(error) };
  revalidatePath("/", "layout");
  return { ok: "Bank details removed." };
}

async function tellWorker(supabase: Db, employeeId: string) {
  const key = process.env.RESEND_API_KEY;
  const me = await getCurrentMember();
  const { data: emp } = await supabase.from("employees").select("full_name, email").eq("id", employeeId).maybeSingle();
  if (!key || !emp?.email) return;
  const firm = me?.member?.business?.name ?? "your employer";
  await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Worksbridge <security@worksbridge.co.uk>",
      to: [emp.email],
      subject: "Your bank details were changed",
      text: `Hi ${emp.full_name},\n\nThe bank details ${firm} uses to pay you were just changed in Worksbridge.\n\nIf this was you or you expected it, you don't need to do anything.\n\nIf it wasn't, contact ${firm} straight away before your next payday. Changing someone's bank details is a common way of stealing wages.\n\nWorksbridge`,
    }),
    signal: AbortSignal.timeout(5000),
  }).catch(() => undefined); // the change is saved and logged either way
}

const money = (v: FormDataEntryValue | null) => {
  const s = String(v ?? "").replace(/[£,\s]/g, "");
  if (!s) return 0;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : NaN;
};

/** Owners, admins and managers record a payment to a worker. The database checks who may. */
export async function addPayRecord(employeeId: string, _: PayState, fd: FormData): Promise<PayState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!isUuid(employeeId) || !business) return { error: "Not found." };
  const paid_on = String(fd.get("paid_on") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(paid_on)) return { error: "Enter the date they were paid." };
  const v = { gross: money(fd.get("gross")), tax: money(fd.get("tax")), ni: money(fd.get("ni")), pension: money(fd.get("pension")), other_deductions: money(fd.get("other_deductions")) };
  if (Object.values(v).some(Number.isNaN)) return { error: "Check the amounts: numbers only, like 1250.00." };
  if (!v.gross) return { error: "Enter the gross pay (before deductions)." };
  if (v.tax + v.ni + v.pension + v.other_deductions > v.gross) return { error: "Deductions can't be more than the gross pay." };
  const method = ["Bank transfer", "Cash", "Cheque", "Other"].includes(String(fd.get("method"))) ? String(fd.get("method")) : "Bank transfer";
  const supabase = await createClient();
  const { error } = await supabase.from("pay_records").insert({
    business_id: business.id, employee_id: employeeId, paid_on, ...v, method,
    period: String(fd.get("period") ?? "").trim().slice(0, 50) || null, notes: String(fd.get("notes") ?? "").trim().slice(0, 500) || null,
  });
  if (error) return { error: "You can't record pay for this person." };
  revalidatePath("/", "layout");
  return { ok: "Payment recorded." };
}

export async function deletePayRecord(id: string) {
  if (!isUuid(id) || (await inDemo())) return;
  await (await createClient()).from("pay_records").delete().eq("id", id); // the database checks who may
  revalidatePath("/", "layout");
}

/** Owners, admins and managers bring across past pay from their old payroll. Nothing is saved unless every row reads; payments already here are skipped. */
export async function importPay(_: PayImportState, fd: FormData): Promise<PayImportState> {
  if (await inDemo()) return { errors: [DEMO_REFUSAL] };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin", "manager"].includes(me?.member?.role ?? "")) return { errors: ["Only owners, admins and managers can do this."] };
  const text = String(fd.get("text") ?? "");
  if (!text.trim()) return { errors: ["Choose a file or paste the rows first."] };
  if (text.length > 2_000_000) return { errors: ["That's too much in one go. Split it into smaller files."] };
  const supabase = await createClient();
  const { data: staff } = await supabase.from("employees").select("id, full_name").eq("business_id", business.id);
  const people = new Map((staff ?? []).map((e) => [normaliseName(e.full_name), e.id as string]));
  const prepared = preparePayImport(text, people);
  if ("errors" in prepared) return { errors: prepared.errors };
  const dates = prepared.rows.map((r) => r.paid_on).sort();
  const { data: existing } = await supabase.from("pay_records").select("employee_id, paid_on, gross").gte("paid_on", dates[0]).lte("paid_on", dates[dates.length - 1]);
  const key = (r: { employee_id: string; paid_on: string; gross: number }) => `${r.employee_id}|${r.paid_on}|${Number(r.gross).toFixed(2)}`;
  const seen = new Set((existing ?? []).map(key));
  const fresh = prepared.rows.filter((r) => !seen.has(key(r)) && (seen.add(key(r)), true));
  if (fresh.length) {
    const { error } = await supabase.from("pay_records").insert(fresh.map((r) => ({ ...r, business_id: business.id, method: "Bank transfer", notes: "Imported from previous payroll" })));
    if (error) return { errors: ["You can't import pay for this business."] };
  }
  revalidatePath("/", "layout");
  const skipped = prepared.rows.length - fresh.length;
  return { ok: `${fresh.length} payment${fresh.length === 1 ? "" : "s"} added${skipped ? `, ${skipped} already here so skipped` : ""}.` };
}
