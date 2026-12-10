"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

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

export async function addCertificate(employeeId: string, fd: FormData) {
  const name = String(fd.get("name") ?? "").trim().slice(0, 200);
  const kind = fd.get("kind") === "training" ? "training" : "qualification";
  const expires = String(fd.get("expires_on") ?? "");
  const me = await getCurrentMember();
  if (!isUuid(employeeId) || !name || !me?.member?.business) return;
  const supabase = await createClient();
  await supabase.from("employee_certificates").insert({
    business_id: me.member.business.id,
    employee_id: employeeId,
    name,
    kind,
    expires_on: /^\d{4}-\d{2}-\d{2}$/.test(expires) ? expires : null,
  });
  revalidatePath(`/employees/${employeeId}`);
}

export async function removeCertificate(employeeId: string, certificateId: string) {
  if (!isUuid(employeeId) || !isUuid(certificateId)) return;
  const supabase = await createClient();
  await supabase.from("employee_certificates").delete().eq("id", certificateId);
  revalidatePath(`/employees/${employeeId}`);
}
