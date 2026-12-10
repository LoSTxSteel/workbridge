"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

type Mark = "read" | "complete" | "dismiss";
const COLUMN: Record<Mark, "read_at" | "completed_at" | "dismissed_at"> = { read: "read_at", complete: "completed_at", dismiss: "dismissed_at" };

export async function markNotification(id: number, mark: Mark) {
  if (!Number.isSafeInteger(id) || !(mark in COLUMN)) return;
  const supabase = await createClient();
  const now = new Date().toISOString();
  // Completing or dismissing also counts as reading it.
  await supabase.from("notifications").update(mark === "read" ? { read_at: now } : { [COLUMN[mark]]: now, read_at: now }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function markAllRead() {
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/", "layout");
}

export async function saveReminderSettings(_: { error?: string; ok?: string } | undefined, fd: FormData) {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !["owner", "admin"].includes(me!.member!.role)) return { error: "Only owners and admins can change reminder settings." };
  const days = [...new Set(String(fd.get("days_before") ?? "").split(/[\s,]+/).filter(Boolean).map(Number))];
  if (!days.length || days.length > 10 || days.some((d) => !Number.isInteger(d) || d < 0 || d > 365)) {
    return { error: "Enter up to 10 whole numbers of days between 0 and 365, separated by commas (0 = on the day)." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("reminder_settings")
    .upsert({ business_id: business.id, days_before: days.sort((a, b) => b - a), notify_overdue: fd.get("notify_overdue") === "on" });
  revalidatePath("/reminders");
  return error ? { error: "Couldn't save the settings." } : { ok: "Saved. New reminders will follow these settings from tomorrow morning." };
}
