"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { londonToUtc, RIDDOR, SAFETY_KINDS, type SafetyKind } from "@/lib/safety";

export type SafetyState = { error?: string; ok?: string } | undefined;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const str = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
const STAFF = ["owner", "admin", "manager"];

/** Anyone in the business can report an accident. The reporter comes from the login (the database stamps it). */
export async function reportAccident(_: SafetyState, fd: FormData): Promise<SafetyState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business) return { error: "Not found." };
  const date = str(fd, "date", 10);
  const time = str(fd, "time", 5) || "12:00";
  const jobId = str(fd, "job_id", 36);
  const row = {
    business_id: business.id,
    job_id: isUuid(jobId) ? jobId : null,
    happened_at: londonToUtc(date, time),
    location: str(fd, "location", 300),
    injured_name: str(fd, "injured_name", 120),
    injured_is_worker: fd.get("injured_is_worker") !== "public",
    what_happened: str(fd, "what_happened", 4000),
    injury: str(fd, "injury", 1000),
    first_aid: str(fd, "first_aid", 1000),
    witnesses: str(fd, "witnesses", 500),
    riddor: str(fd, "riddor", 30) in RIDDOR ? str(fd, "riddor", 30) : "unsure",
  };
  if (!DATE.test(date) || !/^\d{2}:\d{2}$/.test(time)) return { error: "Enter the date and time it happened." };
  if (date > new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" })) return { error: "The date can't be in the future." };
  if (!row.injured_name) return { error: "Enter the name of the person hurt." };
  if (!row.what_happened) return { error: "Describe what happened." };
  const { error } = await (await createClient()).from("accidents").insert(row);
  if (error) return { error: "Couldn't save the report. Please try again." };
  revalidatePath("/safety");
  return { ok: "Accident reported. Thank you. A manager will follow it up." };
}

/** Owners and admins: set whether it's reportable, and when it was reported to the HSE. */
export async function updateRiddor(id: string, fd: FormData) {
  if (!isUuid(id)) return;
  const kind = str(fd, "riddor", 30);
  const reported = str(fd, "reported_on", 10);
  if (!(kind in RIDDOR)) return;
  await (await createClient()).from("accidents").update({ riddor: kind, riddor_reported_on: DATE.test(reported) ? reported : null }).eq("id", id);
  revalidatePath("/safety");
  revalidatePath("/dashboard");
}

/** Staff record a toolbox talk and tick who attended. */
export async function saveToolboxTalk(_: SafetyState, fd: FormData): Promise<SafetyState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !STAFF.includes(me!.member!.role)) return { error: "Only managers can record toolbox talks." };
  const topic = str(fd, "topic", 200);
  const day = str(fd, "given_on", 10);
  const jobId = str(fd, "job_id", 36);
  const people = fd.getAll("attendee").map(String).filter(isUuid);
  if (!topic) return { error: "Enter the topic." };
  if (!DATE.test(day)) return { error: "Enter the date of the talk." };
  if (people.length === 0) return { error: "Tick who attended." };
  const supabase = await createClient();
  const { data: talk, error } = await supabase.from("toolbox_talks")
    .insert({ business_id: business.id, topic, notes: str(fd, "notes", 4000), given_on: day, given_by: str(fd, "given_by", 120), job_id: isUuid(jobId) ? jobId : null })
    .select("id").single();
  if (error || !talk) return { error: "Couldn't save the talk. Please try again." };
  const { error: attErr } = await supabase.from("toolbox_attendees").insert(people.map((employee_id) => ({ talk_id: talk.id, business_id: business.id, employee_id })));
  if (attErr) {
    await supabase.from("toolbox_talks").delete().eq("id", talk.id); // don't leave a talk with nobody on it
    return { error: "Couldn't save who attended. Please try again." };
  }
  revalidatePath("/safety");
  return { ok: `Toolbox talk saved with ${people.length} ${people.length === 1 ? "person" : "people"}.` };
}

export async function deleteToolboxTalk(id: string) {
  if (!isUuid(id)) return;
  await (await createClient()).from("toolbox_talks").delete().eq("id", id);
  revalidatePath("/safety");
}

/** Staff write or update a job's RAMS or site induction. Any change means everyone signs again (the database bumps the version). */
export async function saveSafetyDoc(jobId: string, kind: SafetyKind, _: SafetyState, fd: FormData): Promise<SafetyState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !isUuid(jobId) || !(kind in SAFETY_KINDS)) return { error: "Not found." };
  if (!STAFF.includes(me!.member!.role)) return { error: "Only managers can change this." };
  const headings = fd.getAll("heading").map((h) => String(h).trim().slice(0, 120));
  const texts = fd.getAll("text").map((t) => String(t).trim().slice(0, 4000));
  const sections = headings.map((heading, i) => ({ heading, text: texts[i] ?? "" })).filter((s) => s.heading && s.text);
  const docId = str(fd, "document_id", 36);
  const title = str(fd, "title", 200) || SAFETY_KINDS[kind].title;
  if (sections.length === 0 && !isUuid(docId)) return { error: "Fill in at least one section, or attach a document from the job's documents." };
  const { error } = await (await createClient()).from("safety_docs")
    .upsert({ business_id: business.id, job_id: jobId, kind, title, sections, document_id: isUuid(docId) ? docId : null }, { onConflict: "job_id,kind" });
  if (error) return { error: "Couldn't save. Please try again." };
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/my-jobs");
  return { ok: "Saved. Everyone on the job needs to sign this version." };
}

/** Someone on the job's team signs the current version for themselves (the database checks the version and the team). */
export async function signSafetyDoc(docId: string, _: SafetyState, fd: FormData): Promise<SafetyState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !isUuid(docId)) return { error: "Not found." };
  const name = str(fd, "signed_name", 120);
  const version = Number(fd.get("version"));
  const jobId = str(fd, "job_id", 36);
  if (fd.get("confirm") !== "on") return { error: "Tick the box to confirm you've read and understood it." };
  if (name.length < 2) return { error: "Type your full name to sign." };
  if (!Number.isInteger(version) || !isUuid(jobId)) return { error: "Refresh the page and try again." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: emp } = await supabase.from("employees").select("id").eq("business_id", business.id).eq("user_id", user?.id ?? "").maybeSingle();
  if (!emp) return { error: "Your login isn't linked to an employee record. Ask your manager." };
  const { error } = await supabase.from("safety_signoffs").insert({ business_id: business.id, job_id: jobId, safety_doc_id: docId, version, employee_id: emp.id, signed_name: name });
  if (error?.code === "23505") return { ok: "You've already signed this version." };
  if (error) return { error: error.code === "P0001" ? error.message : "You can't sign this. Check you're on this job." };
  revalidatePath("/my-jobs");
  revalidatePath(`/jobs/${jobId}`);
  return { ok: "Signed. Thank you." };
}
