"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { LEAVE_KINDS } from "@/lib/leave";

export type LeaveState = { error?: string; ok?: string } | undefined;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const done = () => { revalidatePath("/leave"); revalidatePath("/calendar"); };

/** Ask for leave. Employees can only ask for themselves (the database checks); staff can pick anyone. */
export async function requestLeave(_: LeaveState, fd: FormData): Promise<LeaveState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business) return { error: "Not found." };
  const supabase = await createClient();
  const staff = me.member!.role !== "employee" && !!fd.get("employee_id");
  let employeeId = String(fd.get("employee_id") ?? "");
  if (me.member!.role === "employee" || !employeeId) {
    const { data: { user } } = await supabase.auth.getUser();
    const { data } = await supabase.from("employees").select("id").eq("user_id", user?.id ?? "").maybeSingle();
    if (!data) return { error: me.member!.role === "employee" ? "Your login isn't linked to an employee record. Ask your manager." : "Choose who the leave is for." };
    employeeId = data.id;
  }
  const start = String(fd.get("start_date") ?? "");
  const end = String(fd.get("end_date") ?? "") || start;
  const kind = String(fd.get("kind") ?? "holiday");
  if (!isUuid(employeeId) || !DATE.test(start) || !DATE.test(end)) return { error: "Choose the first and last day." };
  if (end < start) return { error: "The last day can't be before the first day." };
  if (!(kind in LEAVE_KINDS)) return { error: "Choose a type of leave." };
  const { error } = await supabase.from("leave_requests").insert({
    business_id: business.id, employee_id: employeeId, start_date: start, end_date: end, kind,
    note: String(fd.get("note") ?? "").trim().slice(0, 500) || null,
    ...(staff ? { status: "approved" } : {}), // a manager adding it has already approved it
  });
  if (error) return { error: error.code === "23514" ? "Leave can be up to a year at a time." : "Couldn't send the request. Please try again." };
  done();
  return { ok: staff ? "Leave added and approved." : "Applied. It isn't booked until a manager approves it. You'll see the answer here." };
}

/** Owners, admins and managers only (the database checks). */
export async function decideLeave(id: string, status: "approved" | "declined") {
  if (!isUuid(id) || (status !== "approved" && status !== "declined")) return;
  await (await createClient()).from("leave_requests").update({ status }).eq("id", id);
  done();
}

/** Employees can cancel their own pending request; staff can remove any. */
export async function cancelLeave(id: string) {
  if (!isUuid(id)) return;
  await (await createClient()).from("leave_requests").delete().eq("id", id);
  done();
}
