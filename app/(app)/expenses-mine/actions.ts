"use server";

import { revalidatePath } from "next/cache";
import { RESOURCES, type Resource } from "@/lib/resources";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid, validate } from "@/lib/validate";

export type MyExpenseState = { error?: string; ok?: string } | undefined;

/** A team member adds their own expense. No approval: it's recorded straight away and always theirs (the database checks). */
export async function addMyExpense(_: MyExpenseState, fd: FormData): Promise<MyExpenseState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business) return { error: "Not found." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: emp } = await supabase.from("employees").select("id").eq("user_id", user?.id ?? "").maybeSingle();
  if (!emp) return { error: "Your login isn't linked to an employee record. Ask your manager." };
  const forced: Record<string, string> = { employee_id: emp.id, status: "approved" };
  const result = validate((RESOURCES.expenses as Resource).fields, (n) => forced[n] ?? fd.get(n)?.toString() ?? null);
  if ("error" in result) return result;
  const { error } = await supabase.from("expenses").insert({ ...result.row, business_id: business.id });
  if (error) return { error: "Couldn't save. Please check the details." };
  revalidatePath("/expenses");
  return { ok: fd.get("paid_with") === "own" ? "Saved. Your manager can see you need paying back." : "Saved." };
}

/** Only their own, and only until it's been paid back (the database checks). */
export async function deleteMyExpense(id: string) {
  if (!isUuid(id)) return;
  await (await createClient()).from("expenses").delete().eq("id", id).eq("status", "approved");
  revalidatePath("/expenses");
}

/** Managers and above: mark everything owed to one person as paid back (employees can't update expenses at all). */
export async function markPaidBack(employeeId: string) {
  if (!isUuid(employeeId)) return;
  await (await createClient()).from("expenses").update({ status: "paid_back" }).eq("employee_id", employeeId).eq("status", "approved").eq("paid_with", "own");
  revalidatePath("/expenses");
}
