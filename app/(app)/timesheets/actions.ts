"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type TimeState = { error?: string; ok?: string } | undefined;

const MAX_SHIFT_MS = 24 * 3_600_000;

function parseBreak(fd: FormData) {
  const n = Number(fd.get("break_minutes") ?? 0);
  return Number.isInteger(n) && n >= 0 && n <= 600 ? n : null;
}
function parseTimes(fd: FormData): { clock_in: string; clock_out: string } | string {
  const a = new Date(String(fd.get("clock_in") ?? ""));
  const b = new Date(String(fd.get("clock_out") ?? ""));
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return "Please enter a start and finish time.";
  if (b <= a) return "The finish time must be after the start time.";
  if (b.getTime() - a.getTime() > MAX_SHIFT_MS) return "A single entry can't be longer than 24 hours.";
  if (b.getTime() > Date.now() + 5 * 60_000) return "Times can't be in the future.";
  return { clock_in: a.toISOString(), clock_out: b.toISOString() };
}
const optionalJob = (fd: FormData) => {
  const j = String(fd.get("job_id") ?? "");
  return isUuid(j) ? j : null;
};

async function context() {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!me || !business) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("employees").select("id").eq("user_id", me.userId).eq("business_id", business.id).maybeSingle();
  return { supabase, businessId: business.id, role: me.member!.role, employeeId: (data?.id as string | undefined) ?? null };
}

export async function clockIn(_: TimeState, fd: FormData): Promise<TimeState> {
  const c = await context();
  if (!c?.employeeId) return { error: "Your login isn't linked to an employee record. Ask your manager." };
  const { error } = await c.supabase.from("time_entries").insert({ business_id: c.businessId, employee_id: c.employeeId, job_id: optionalJob(fd) });
  revalidatePath("/timesheets");
  if (error?.code === "23505") return { error: "You're already clocked in." };
  return error ? { error: "Couldn't clock in. Please try again." } : { ok: "Clocked in." };
}

export async function clockOut(entryId: string, _: TimeState, fd: FormData): Promise<TimeState> {
  const c = await context();
  const breaks = parseBreak(fd);
  if (!c || !isUuid(entryId)) return { error: "Not found." };
  if (breaks === null) return { error: "Breaks must be between 0 and 600 minutes." };
  const { data, error } = await c.supabase
    .from("time_entries")
    .update({ clock_out: new Date().toISOString(), break_minutes: breaks, status: "submitted", notes: String(fd.get("notes") ?? "").slice(0, 1000) || null })
    .eq("id", entryId)
    .is("clock_out", null)
    .select("id");
  revalidatePath("/timesheets");
  if (error?.code === "23514") return { error: "Your break is longer than the time worked." };
  return error || !data?.length ? { error: "Couldn't clock out. Please refresh and try again." } : { ok: "Clocked out and submitted for approval." };
}

/** Managers: add a finished entry for anyone (e.g. staff without a login). It goes straight in as approved. */
export async function addEntry(_: TimeState, fd: FormData): Promise<TimeState> {
  const c = await context();
  const employeeId = String(fd.get("employee_id") ?? "");
  const times = parseTimes(fd);
  const breaks = parseBreak(fd);
  if (!c || c.role === "employee") return { error: "You don't have permission to do that." };
  if (!isUuid(employeeId)) return { error: "Please choose an employee." };
  if (typeof times === "string") return { error: times };
  if (breaks === null) return { error: "Breaks must be between 0 and 600 minutes." };
  const { error } = await c.supabase.from("time_entries").insert({ business_id: c.businessId, employee_id: employeeId, job_id: optionalJob(fd), ...times, break_minutes: breaks, status: "approved" });
  revalidatePath("/timesheets");
  return error ? { error: error.code === "23514" ? "The break is longer than the time worked." : "Couldn't save the entry." } : { ok: "Entry added." };
}

/** Managers: correct times. The change (before and after) is kept in the audit log automatically. */
export async function correctEntry(entryId: string, _: TimeState, fd: FormData): Promise<TimeState> {
  const c = await context();
  const times = parseTimes(fd);
  const breaks = parseBreak(fd);
  if (!c || c.role === "employee" || !isUuid(entryId)) return { error: "You don't have permission to do that." };
  if (typeof times === "string") return { error: times };
  if (breaks === null) return { error: "Breaks must be between 0 and 600 minutes." };
  const { data, error } = await c.supabase.from("time_entries").update({ ...times, break_minutes: breaks, status: "approved" }).eq("id", entryId).select("id");
  revalidatePath("/timesheets");
  return error || !data?.length ? { error: "Couldn't save the correction." } : { ok: "Corrected and approved." };
}

export async function reviewEntry(entryId: string, status: "approved" | "rejected") {
  const c = await context();
  if (!c || c.role === "employee" || !isUuid(entryId) || !["approved", "rejected"].includes(status)) return;
  await c.supabase.from("time_entries").update({ status }).eq("id", entryId).neq("status", "open");
  revalidatePath("/timesheets");
}
