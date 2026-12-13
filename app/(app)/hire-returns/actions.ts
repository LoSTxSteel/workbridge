"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type ReturnState = { error?: string; ok?: string } | undefined;

/** Ticked hires: either back already (actual return date) or booked to go back (expected return date). */
export async function returnHires(_: ReturnState, fd: FormData): Promise<ReturnState> {
  const me = await getCurrentMember();
  if (!me?.member || me.member.role === "employee") return { error: "You don't have permission to do that." };
  const ids = fd.getAll("hire").map(String).filter(isUuid);
  const date = String(fd.get("date") ?? "");
  const already = fd.get("mode") === "returned";
  if (ids.length === 0) return { error: "Tick at least one machine." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Choose a date." };
  const { data, error } = await (await createClient())
    .from("hires")
    .update(already ? { actual_return: date } : { expected_return: date })
    .in("id", ids)
    .is("actual_return", null)
    .select("id");
  if (error) return { error: error.code === "23514" ? "The date can't be before a hire started. Check the date." : "Couldn't save. Please try again." };
  revalidatePath("/machinery");
  revalidatePath("/hire-returns");
  const n = data?.length ?? 0;
  return { ok: `${n} machine${n === 1 ? "" : "s"} ${already ? "marked as returned. Hire costs stop on that date." : "booked to go back on that date. You'll get a reminder."}` };
}
