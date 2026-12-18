"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

export type TeamState = { ok?: string; error?: string } | undefined;

// The database checks permission and rank on every one of these; messages it raises (code 22023/42501) are written for people.
const said = (e: { code?: string; message: string } | null, fallback: string) =>
  e ? ({ error: e.code === "22023" || e.code === "42501" ? e.message.replace("Not allowed", "Your support level can't do that.") : fallback }) : null;

/** Create a level (no id) or change one: name, rank and what it can do. */
export async function saveLevel(id: string | null, _: TeamState, fd: FormData): Promise<TeamState> {
  if (id && !isUuid(id)) return { error: "Not found." };
  const on = (k: string) => fd.get(k) === "on";
  const { error } = await (await createClient()).rpc("support_level_save", {
    p_id: id, p_name: String(fd.get("name") ?? ""), p_rank: Number(fd.get("rank")),
    p_logins: on("logins"), p_import: on("import"), p_suspend: on("suspend"), p_billing: on("billing"), p_team: on("team"),
  });
  const bad = said(error, "Couldn't save the level.");
  if (bad) return bad;
  revalidatePath("/support/team");
  return { ok: id ? "Level saved." : "Level created." };
}

export async function deleteLevel(id: string, _: TeamState): Promise<TeamState> {
  if (!isUuid(id)) return { error: "Not found." };
  const { error } = await (await createClient()).rpc("support_level_delete", { p_id: id });
  const bad = said(error, "Couldn't remove the level.");
  if (bad) return bad;
  revalidatePath("/support/team");
  return { ok: "Level removed." };
}

/** Invite someone to the support team. A brand-new email gets an invite to choose a password; an existing login is added as it is. */
export async function addPerson(_: TeamState, fd: FormData): Promise<TeamState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const level = String(fd.get("level") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return { error: "That email doesn't look right." };
  if (!name) return { error: "Add their name." };
  if (!isUuid(level)) return { error: "Pick a level." };
  const supabase = await createClient();
  const { data: access } = await supabase.rpc("my_support_access");
  if (!access?.team) return { error: "Your support level can't add people." };
  // Check the level first so a refused add doesn't leave a stray invite behind (the database checks again).
  const { data: team } = await supabase.rpc("support_team");
  const picked = (team?.levels as { id: string; rank: number }[] | undefined)?.find((l) => l.id === level);
  if (!picked || picked.rank <= access.rank) return { error: "Pick a level ranked below yours." };
  const admin = adminClient();
  if (!admin) return { error: "Not available on the server right now." };
  const site = process.env.URL ?? `https://${(await headers()).get("host")}`;
  const { error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, { redirectTo: `${site}/auth/accept`, data: { full_name: name } });
  const existing = inviteError && /registered|exists/i.test(inviteError.message);
  if (inviteError && !existing) return { error: /rate limit/i.test(inviteError.message) ? "Too many emails sent recently. Try again in an hour." : "Couldn't send the invite." };
  const bad = said((await supabase.rpc("support_staff_add", { p_email: email, p_name: name, p_level: level })).error, "Couldn't add them.");
  if (bad) return bad;
  revalidatePath("/support/team");
  return { ok: existing
    ? `${name} already had a Worksbridge login, so they're added. They log in at /support/login and must turn on 2-step verification first.`
    : `Invite sent to ${email}. They choose a password, then turn on 2-step verification before they can get in.` };
}

export async function setPersonLevel(userId: string, _: TeamState, fd: FormData): Promise<TeamState> {
  const level = String(fd.get("level") ?? "");
  if (!isUuid(userId) || !isUuid(level)) return { error: "Not found." };
  const bad = said((await (await createClient()).rpc("support_staff_set_level", { p_user: userId, p_level: level })).error, "Couldn't change their level.");
  if (bad) return bad;
  revalidatePath("/support/team");
  return { ok: "Level changed." };
}

/** Takes them out of the support team straight away. Their login itself stays (it may also be a customer login). */
export async function removePerson(userId: string, _: TeamState): Promise<TeamState> {
  if (!isUuid(userId)) return { error: "Not found." };
  const bad = said((await (await createClient()).rpc("support_staff_remove", { p_user: userId })).error, "Couldn't remove them.");
  if (bad) return bad;
  revalidatePath("/support/team");
  return { ok: "Removed from the support team." };
}
