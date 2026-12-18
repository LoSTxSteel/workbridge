"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { shift, weekStart } from "@/lib/calendar";
import { parseRotaCell } from "@/lib/rota";

// Each action goes back to the same week with a short message. The database (RLS) decides who may change what.
function back(week: string, msg: string): never {
  revalidatePath("/rota");
  redirect(`/rota?w=${week}&msg=${encodeURIComponent(msg)}`);
}

async function business() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  return role && role !== "employee" ? me?.member?.business?.id ?? null : null;
}

/** Set or clear where one person is on one day. */
export async function setRotaCell(fd: FormData) {
  const day = String(fd.get("day") ?? "");
  const week = weekStart(day);
  const employee = String(fd.get("employee_id") ?? "");
  const bid = await business();
  if (!bid) back(week, "Only owners, admins and managers can change the rota.");
  if (await inDemo()) back(week, DEMO_REFUSAL);
  if (!isUuid(employee) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) back(week, "Something was wrong with that day. Try again.");
  const cell = parseRotaCell(String(fd.get("choice") ?? ""), String(fd.get("place") ?? ""), String(fd.get("note") ?? ""));
  if ("error" in cell) back(week, cell.error);
  const supabase = await createClient();
  const { error } = "clear" in cell
    ? await supabase.from("rota_entries").delete().eq("employee_id", employee).eq("day", day)
    : await supabase.from("rota_entries").upsert({ business_id: bid, employee_id: employee, day, ...cell, updated_at: new Date().toISOString() }, { onConflict: "employee_id,day" });
  back(week, error ? "Couldn't save that. Check you're still logged in and try again." : "Saved.");
}

/** Copy last week's set days onto this week. Days already set this week are left alone. */
export async function copyLastWeek(fd: FormData) {
  const week = weekStart(String(fd.get("week") ?? ""));
  const bid = await business();
  if (!bid) back(week, "Only owners, admins and managers can change the rota.");
  if (await inDemo()) back(week, DEMO_REFUSAL);
  const supabase = await createClient();
  const { data, error } = await supabase.from("rota_entries").select("employee_id, day, job_id, place, note").gte("day", shift(week, -7)).lte("day", shift(week, -1));
  if (error) back(week, "Couldn't read last week. Try again.");
  if (!data?.length) back(week, "Nothing was set last week, so there's nothing to copy.");
  const rows = data.map((r) => ({ ...r, business_id: bid, day: shift(r.day, 7) }));
  const { error: e2 } = await supabase.from("rota_entries").upsert(rows, { onConflict: "employee_id,day", ignoreDuplicates: true });
  back(week, e2 ? "Couldn't copy last week. Try again." : "Copied last week. Days you'd already set were kept.");
}

/** Whether workers can see everyone's rota, or only their own. */
export async function setTeamVisible(fd: FormData) {
  const week = weekStart(String(fd.get("week") ?? ""));
  const bid = await business();
  if (!bid) back(week, "Only owners, admins and managers can change this.");
  if (await inDemo()) back(week, DEMO_REFUSAL);
  const supabase = await createClient();
  const { error } = await supabase.from("rota_settings").upsert({ business_id: bid, team_visible: fd.get("team_visible") === "on" });
  back(week, error ? "Couldn't save that setting. Try again." : "Saved who can see the rota.");
}
