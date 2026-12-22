"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isUuid, validate } from "@/lib/validate";
import { inviteWait } from "@/lib/backupCodes";
import { getResource } from "@/lib/resources";
import { MAX_DOC_BYTES, safeDocName } from "@/lib/docs";
import { CERT_BUCKET } from "@/lib/plantCerts";

// The database decides who may do these (staff for job teams, owners/admins for certificates).

export async function assignEmployee(jobId: string, fd: FormData) {
  const employeeId = String(fd.get("employee_id") ?? "");
  const me = await getCurrentMember();
  if (!isUuid(jobId) || !isUuid(employeeId) || !me?.member?.business) return;
  const supabase = await createClient();
  await supabase.from("job_assignments").insert({ business_id: me.member.business.id, job_id: jobId, employee_id: employeeId });
  revalidatePath(`/jobs/${jobId}`);
}

export async function unassignEmployee(jobId: string, employeeId: string) {
  if (!isUuid(jobId) || !isUuid(employeeId)) return;
  const supabase = await createClient();
  await supabase.from("job_assignments").delete().eq("job_id", jobId).eq("employee_id", employeeId);
  revalidatePath(`/jobs/${jobId}`);
}

export type CertState = { error?: string; ok?: string } | undefined;

/** Adds a card, ticket or course, with an optional photo or PDF of it. employeeId null = the person adding their own.
 *  The database decides who may (owners/admins for anyone, employees for themselves); the file is only stored after the row is allowed. */
export async function addCertificate(employeeId: string | null, _prev: CertState, fd: FormData): Promise<CertState> {
  const name = String(fd.get("name") ?? "").trim().slice(0, 200);
  const kind = fd.get("kind") === "training" ? "training" : "qualification";
  const expires = String(fd.get("expires_on") ?? "");
  const file = fd.get("photo");
  const photo = file instanceof File && file.size > 0 ? file : null;
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!business || !me) return { error: "Please log in again." };
  if (await inDemo()) return { error: DEMO_REFUSAL };
  if (!name) return { error: "Add the name of the card or course." };
  const supabase = await createClient();
  const id = employeeId ?? (await supabase.from("employees").select("id").eq("business_id", business.id).eq("user_id", me.userId).maybeSingle()).data?.id;
  if (!isUuid(id)) return { error: "Your login isn't linked to a staff record yet. Ask your manager." };
  let path: string | null = null;
  if (photo) {
    if (photo.size > MAX_DOC_BYTES) return { error: "That file is over 4 MB. Try a smaller photo or a PDF." };
    const safe = safeDocName(photo.name);
    if (!safe) return { error: "Use a photo or a PDF." };
    path = `${business.id}/people/${id}/${crypto.randomUUID()}-${safe}`;
  }
  const { data: row, error } = await supabase.from("employee_certificates").insert({
    business_id: business.id, employee_id: id, name, kind,
    expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null,
    path, content_type: photo?.type.slice(0, 100) || null,
  }).select("id").single();
  if (error || !row) return { error: "You can't add this here." };
  if (photo && path) {
    const admin = adminClient();
    const up = admin ? await admin.storage.from(CERT_BUCKET).upload(path, photo, { contentType: photo.type || "application/octet-stream", upsert: false }) : { error: true };
    if (up.error) {
      await (admin ?? supabase).from("employee_certificates").delete().eq("id", row.id); // employees can't delete, so tidy up as the server
      return { error: "The upload failed. Please try again." };
    }
  }
  revalidatePath(`/employees/${id}`);
  revalidatePath("/account");
  return { ok: `${name} added.` };
}

export async function removeCertificate(employeeId: string, certificateId: string) {
  if (!isUuid(employeeId) || !isUuid(certificateId)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("employee_certificates").delete().eq("id", certificateId).select("path").maybeSingle();
  if (data?.path) await adminClient()?.storage.from(CERT_BUCKET).remove([data.path]);
  revalidatePath(`/employees/${employeeId}`);
}

export type LoginState = { error?: string; ok?: string } | undefined;

/** Owners/admins load the employee through their own login first, so the database confirms it's their business's employee. */
async function myEmployee(employeeId: string) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!isUuid(employeeId) || (role !== "owner" && role !== "admin")) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("employees").select("email, full_name, login_role, user_id, employment_status, archived").eq("id", employeeId).maybeSingle();
  return data;
}

/** Emails the employee a link; they click it and choose their own password. */
export async function inviteEmployee(employeeId: string, _: LoginState, fd: FormData): Promise<LoginState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const e = await myEmployee(employeeId);
  if (!e) return { error: "Only owners and admins can send invites." };
  const role = String(fd.get("login_role") ?? e.login_role ?? "");
  if (!["employee", "manager", "admin"].includes(role)) return { error: "Choose what they can see." };
  if (!e.email) return { error: "Add their email address on this page and save first." };
  if (e.archived || e.employment_status === "left") return { error: "They're marked as left or archived. Change that first." };
  if (role !== e.login_role) {
    const { error } = await (await createClient()).from("employees").update({ login_role: role }).eq("id", employeeId);
    if (error) return { error: error.message.includes("Your plan includes") ? error.message : "Couldn't set their login type." };
  }
  if (e.user_id) return { error: "They already have a login." };
  const admin = adminClient();
  if (!admin) return { error: "Invites aren't set up on the server yet." };
  // One invite per person per 30 minutes. Kept in a server-only table so it can't be reset from the browser.
  const { data: last } = await admin.from("invite_sends").select("sent_at").eq("employee_id", employeeId).maybeSingle();
  const wait = inviteWait(last?.sent_at);
  if (wait) return { error: `An invite was sent to them recently. You can send another in ${wait} minute${wait === 1 ? "" : "s"}.` };
  const { error } = await admin.auth.admin.inviteUserByEmail(e.email, {
    redirectTo: `${process.env.URL ?? `https://${(await headers()).get("host")}`}/auth/accept`,
    data: { full_name: e.full_name },
  });
  if (error) {
    if (/registered|exists/i.test(error.message)) return { error: "That email already has a Worksbridge account. Ask them to log in: once they've confirmed their email they're connected to your business automatically." };
    if (/rate limit/i.test(error.message)) return { error: "Too many emails sent in the last hour. Please try again later." };
    return { error: "Couldn't send the invite. Please check the email address." };
  }
  await admin.from("invite_sends").upsert({ employee_id: employeeId, sent_at: new Date().toISOString() });
  return { ok: `Invite sent to ${e.email}. They click the link in the email and choose a password. If the link expires before they use it, you can send another after 30 minutes.` };
}

/** For a lost phone: clears the employee's 2FA so they can log in with just their password and set it up again. */
export async function resetEmployeeTwoFactor(employeeId: string, _: LoginState): Promise<LoginState> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const e = await myEmployee(employeeId);
  if (!e?.user_id) return { error: "They don't have a login." };
  const admin = adminClient();
  if (!admin) return { error: "Not available right now." };
  // Logins are linked by email, so this login could also belong to another firm: only reset it if it's ours alone, and never the owner's.
  const business = (await getCurrentMember())?.member?.business?.id;
  const { data: seats } = await admin.from("members").select("business_id, role").eq("user_id", e.user_id);
  if (!business || !seats?.length || seats.some((s) => s.business_id !== business || s.role === "owner")) {
    return { error: "This login is also used outside your business, or it's the owner's, so it can't be reset from here. Ask them to contact support." };
  }
  const { data } = await admin.auth.admin.mfa.listFactors({ userId: e.user_id });
  for (const f of data?.factors ?? []) await admin.auth.admin.mfa.deleteFactor({ userId: e.user_id, id: f.id });
  return { ok: "Two-step verification removed. They can log in with their password and turn it on again from their Account page." };
}

/** Adds an inspection to a kit item's history. The database then updates the item's dates and status. */
export async function addKitInspection(kitId: string, fd: FormData) {
  const on = String(fd.get("inspected_on") ?? "");
  const me = await getCurrentMember();
  if (!isUuid(kitId) || !/^\d{4}-\d{2}-\d{2}$/.test(on) || !me?.member?.business) return;
  const supabase = await createClient();
  await supabase.from("kit_inspections").insert({
    business_id: me.member.business.id,
    kit_id: kitId,
    inspected_on: on,
    inspected_by: String(fd.get("inspected_by") ?? "").trim().slice(0, 200) || null,
    result: fd.get("result") === "fail" ? "fail" : "pass",
    notes: String(fd.get("notes") ?? "").trim().slice(0, 2000) || null,
  });
  revalidatePath(`/kit/${kitId}`);
}

export async function removeKitInspection(kitId: string, inspectionId: string) {
  if (!isUuid(kitId) || !isUuid(inspectionId)) return;
  const supabase = await createClient();
  await supabase.from("kit_inspections").delete().eq("id", inspectionId);
  revalidatePath(`/kit/${kitId}`);
}

const JOB_ADD = ["finances", "received-invoices", "expenses"];

/** "Add to this job" forms: saves into the right section (Finances, Received invoices, Expenses, Plant hire)
 *  using that section's own field rules. The job is bound on the server, not taken from the form. */
export async function addToJob(jobId: string, section: string, _: LoginState, fd: FormData): Promise<LoginState> {
  const r = getResource(section);
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!r || !JOB_ADD.includes(section) || !isUuid(jobId) || !business) return { error: "Not found." };
  if (!r.editRoles.includes(me.member!.role)) return { error: "You don't have permission to do that." };
  const result = validate(r.fields, (name) => (name === "job_id" ? jobId : fd.get(name)?.toString() ?? null));
  if ("error" in result) return result;
  const { error } = await (await createClient()).from(r.table).insert({ ...result.row, business_id: business.id });
  if (error) return { error: error.code === "P0001" || error.message.includes("Your plan includes") ? error.message : error.code === "42501" ? "You don't have permission to do that." : "Couldn't save. Please check the details." };
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath(`/${section}`);
  return { ok: `Saved to ${r.title}.` };
}

/** Header button on a job: status Completed, finish date today unless one was already set. */
export async function completeJob(jobId: string) {
  if (!isUuid(jobId)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("jobs").select("completed_date").eq("id", jobId).maybeSingle();
  if (!data) return;
  const today = new Date().toISOString().slice(0, 10);
  await supabase.from("jobs").update({ status: "completed", completed_date: data.completed_date ?? today }).eq("id", jobId);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/jobs");
}

/** Header button on a job: the customer has paid in full. Records the date only; money goes in via "Add payment received". */
export async function markJobPaid(jobId: string) {
  if (!isUuid(jobId)) return;
  const supabase = await createClient();
  await supabase.from("jobs").update({ customer_paid_on: new Date().toISOString().slice(0, 10) }).eq("id", jobId).is("customer_paid_on", null);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/jobs");
}

/** Owner only (the database checks): unlocks a completed job so it can be changed again. */
export async function reopenJob(jobId: string) {
  if (!isUuid(jobId)) return;
  await (await createClient()).from("jobs").update({ status: "in_progress" }).eq("id", jobId);
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/jobs");
}

/** Puts an owned vehicle ("v:<id>") or a current hire ("h:<id>") on a job. */
export async function addJobVehicle(jobId: string, fd: FormData) {
  const [kind, id] = String(fd.get("pick") ?? "").split(":");
  const me = await getCurrentMember();
  if (!isUuid(jobId) || !isUuid(id ?? "") || (kind !== "v" && kind !== "h") || !me?.member?.business) return;
  await (await createClient()).from("job_vehicles").insert({ business_id: me.member.business.id, job_id: jobId, [kind === "v" ? "vehicle_id" : "hire_id"]: id });
  revalidatePath(`/jobs/${jobId}`);
}

export async function removeJobVehicle(jobId: string, rowId: string) {
  if (!isUuid(jobId) || !isUuid(rowId)) return;
  // Kept (with an end date) so hire days on the job can still be costed.
  await (await createClient()).from("job_vehicles").update({ off_job_on: new Date().toISOString().slice(0, 10) }).eq("id", rowId).is("off_job_on", null);
  revalidatePath(`/jobs/${jobId}`);
}

/** Managers and above add a document to a job. The row is saved first (the database checks who may),
 *  then the file goes to private storage. Nobody gets a direct link; see app/documents/[id]. */
export async function uploadJobDocument(jobId: string, _: LoginState, fd: FormData): Promise<LoginState> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const file = fd.get("file");
  if (!isUuid(jobId) || !business) return { error: "Not found." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > MAX_DOC_BYTES) return { error: "That file is over 4 MB. Try a smaller copy or a PDF." };
  const name = safeDocName(file.name);
  if (!name) return { error: "That type of file isn't allowed. Use a PDF, photo, Word or Excel file." };
  const admin = adminClient();
  if (!admin) return { error: "Uploads aren't set up on the server yet." };
  const supabase = await createClient();
  const path = `${business.id}/${jobId}/${crypto.randomUUID()}-${name}`;
  const diaryId = String(fd.get("diary_id") ?? "");
  const { data: row, error } = await supabase.from("job_documents").insert({ business_id: business.id, job_id: jobId, diary_id: isUuid(diaryId) ? diaryId : null, name: file.name.slice(0, 200), path, size_bytes: file.size, content_type: file.type.slice(0, 100) || null }).select("id").single();
  if (error || !row) return { error: error?.code === "P0001" ? error.message : "You can't add documents to this job." };
  const up = await admin.storage.from("job-documents").upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) {
    await supabase.from("job_documents").delete().eq("id", row.id);
    return { error: "The upload failed. Please try again." };
  }
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/my-jobs");
  return { ok: `${file.name} uploaded.` };
}

/** Adds a site diary entry. Staff, or anyone on the job's team (the database checks); the author comes from the login. */
export async function addDiaryEntry(jobId: string, note: string, day: string): Promise<{ id?: string; error?: string }> {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const text = note.trim();
  if (!isUuid(jobId) || !business) return { error: "Not found." };
  if (!text) return { error: "Write what happened on site." };
  if (text.length > 4000) return { error: "That's too long. Keep it under 4,000 characters." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || day > new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" })) return { error: "Choose today or an earlier date." };
  const { data, error } = await (await createClient()).from("job_diary").insert({ business_id: business.id, job_id: jobId, note: text, day }).select("id").single();
  if (error || !data) return { error: error?.code === "P0001" ? error.message : "You can't add to this job's diary." };
  revalidatePath(`/jobs/${jobId}`);
  revalidatePath("/my-jobs");
  return { id: data.id };
}

/** Removes a diary entry and its photos (staff only; the database checks). */
export async function deleteDiaryEntry(jobId: string, entryId: string) {
  if (!isUuid(jobId) || !isUuid(entryId)) return;
  const supabase = await createClient();
  const { data: photos } = await supabase.from("job_documents").select("path").eq("diary_id", entryId);
  const { data } = await supabase.from("job_diary").delete().eq("id", entryId).select("id"); // photo rows go with it
  const admin = adminClient();
  if (data?.length && photos?.length && admin) await admin.storage.from("job-documents").remove(photos.map((p) => p.path));
  revalidatePath(`/jobs/${jobId}`);
}

export async function deleteJobDocument(jobId: string, docId: string) {
  if (!isUuid(jobId) || !isUuid(docId)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("job_documents").delete().eq("id", docId).select("path"); // the database checks who may
  const admin = adminClient();
  if (data?.[0]?.path && admin) await admin.storage.from("job-documents").remove([data[0].path]);
  revalidatePath(`/jobs/${jobId}`);
}
