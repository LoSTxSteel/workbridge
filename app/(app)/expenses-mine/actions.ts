"use server";

import { revalidatePath } from "next/cache";
import { RESOURCES, type Resource } from "@/lib/resources";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid, validate } from "@/lib/validate";

export type MyExpenseState = { error?: string; ok?: string } | undefined;

/** A team member adds their own expense. It's always "submitted" and always theirs (the database checks both). */
export async function addMyExpense(_: MyExpenseState, fd: FormData): Promise<MyExpenseState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business) return { error: "Not found." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: emp } = await supabase.from("employees").select("id").eq("user_id", user?.id ?? "").maybeSingle();
  if (!emp) return { error: "Your login isn't linked to an employee record. Ask your manager." };
  const forced: Record<string, string> = { employee_id: emp.id, status: "submitted" };
  const result = validate((RESOURCES.expenses as Resource).fields, (n) => forced[n] ?? fd.get(n)?.toString() ?? null);
  if ("error" in result) return result;
  const { error } = await supabase.from("expenses").insert({ ...result.row, business_id: business.id });
  if (error) return { error: "Couldn't save. Please check the details." };
  revalidatePath("/expenses");
  return { ok: "Sent to your manager for approval." };
}

/** Only works on their own, still-submitted expenses (the database checks). */
export async function deleteMyExpense(id: string) {
  if (!isUuid(id)) return;
  await (await createClient()).from("expenses").delete().eq("id", id).eq("status", "submitted");
  revalidatePath("/expenses");
}
