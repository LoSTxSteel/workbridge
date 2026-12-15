"use server";

import { revalidatePath } from "next/cache";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/validate";
import { MAX_DOC_BYTES, safeDocName } from "@/lib/docs";
import { emailProblem, EMAILS_PER_DAY } from "@/lib/certEmail";

type State = { error?: string; ok?: string } | undefined;
const BUCKET = "job-documents"; // the same private bucket as job documents, under <business>/plant/<machine>/

/** Owners, admins and managers add a test certificate to a machine. The database checks who may; the file goes to private storage. */
export async function uploadPlantCertificate(plantId: string, _: State, fd: FormData): Promise<State> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const file = fd.get("file");
  const expires = String(fd.get("expires_on") ?? "");
  const kind = fd.get("kind") === "inspection" ? "inspection" : "test";
  if (!isUuid(plantId) || !business) return { error: "Not found." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  if (file.size > MAX_DOC_BYTES) return { error: "That file is over 4 MB. Try a smaller copy or a PDF." };
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) return { error: "Check the expiry date." };
  const name = safeDocName(file.name);
  if (!name) return { error: "That type of file isn't allowed. Use a PDF or a photo." };
  const admin = adminClient();
  if (!admin) return { error: "Uploads aren't set up on the server yet." };
  const supabase = await createClient();
  const path = `${business.id}/plant/${plantId}/${crypto.randomUUID()}-${name}`;
  const { data: row, error } = await supabase
    .from("plant_certificates")
    .insert({ business_id: business.id, plant_id: plantId, name: file.name.slice(0, 200), path, size_bytes: file.size, content_type: file.type.slice(0, 100) || null, expires_on: expires || null, kind })
    .select("id")
    .single();
  if (error || !row) return { error: "You can't add certificates to this machine." };
  const up = await admin.storage.from(BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) {
    await supabase.from("plant_certificates").delete().eq("id", row.id);
    return { error: "The upload failed. Please try again." };
  }
  revalidatePath(`/plant/${plantId}`);
  return { ok: `${file.name} uploaded.` };
}

export async function deletePlantCertificate(plantId: string, certId: string) {
  if (!isUuid(plantId) || !isUuid(certId)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("plant_certificates").delete().eq("id", certId).select("path"); // the database checks who may
  const admin = adminClient();
  if (data?.[0]?.path && admin) await admin.storage.from(BUCKET).remove([data[0].path]);
  revalidatePath(`/plant/${plantId}`);
}

/** Emails a certificate as an attachment. Logged first (the database checks who may), and capped per firm per day. */
export async function emailPlantCertificate(certId: string, _: State, fd: FormData): Promise<State> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const to = String(fd.get("to") ?? "").trim();
  const message = String(fd.get("message") ?? "").trim().slice(0, 1000);
  const problem = emailProblem(to);
  if (problem) return { error: problem };
  const key = process.env.RESEND_API_KEY;
  const admin = adminClient();
  if (!key || !admin) return { error: "Email isn't set up on the server yet. Download it and attach it instead." };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!isUuid(certId) || !business) return { error: "Not found." };

  const supabase = await createClient();
  const { data: cert } = await supabase.from("plant_certificates").select("id, name, path, content_type, kind, plant:plant(name, serial_number)").eq("id", certId).maybeSingle();
  if (!cert) return { error: "Not found." };
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await supabase.from("certificate_emails").select("id", { count: "exact", head: true }).eq("business_id", business.id).gte("created_at", since);
  if ((count ?? 0) >= EMAILS_PER_DAY) return { error: `You've sent ${EMAILS_PER_DAY} certificates today. Download it and attach it instead.` };
  const { error: logError } = await supabase.from("certificate_emails").insert({ business_id: business.id, certificate_id: cert.id, sent_to: to });
  if (logError) return { error: "You can't send certificates for this business." };

  const { data: blob } = await admin.storage.from(BUCKET).download(cert.path);
  if (!blob) return { error: "Couldn't read the file. Please try again." };
  const plant = cert.plant as unknown as { name: string; serial_number: string | null } | null;
  const what = cert.kind === "inspection" ? "inspection certificate" : "test certificate";
  const machine = plant ? `${plant.name}${plant.serial_number ? ` (serial ${plant.serial_number})` : ""}` : "a machine";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: `${business.name.replace(/[<>"\r\n]/g, "").slice(0, 60)} via Worksbridge <certificates@worksbridge.co.uk>`,
        to: [to],
        reply_to: me?.email ? [me.email] : undefined,
        subject: `${what[0].toUpperCase()}${what.slice(1)}: ${machine}`.slice(0, 200),
        // plain text only, so nothing typed into the app can become a link or HTML
        text: `${business.name} has sent you ${cert.kind === "inspection" ? "an" : "a"} ${what} for ${machine}.\n\n${message ? `${message}\n\n` : ""}The certificate is attached (${cert.name}).\n\nReply to this email to contact ${business.name}.\n\nSent with Worksbridge, worksbridge.co.uk`,
        attachments: [{ filename: cert.name, content: Buffer.from(await blob.arrayBuffer()).toString("base64") }],
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return { error: "The email couldn't be sent. Please try again, or download it instead." };
  } catch {
    return { error: "The email couldn't be sent. Please try again, or download it instead." };
  }
  return { ok: `Sent to ${to}.` };
}

/** The Owned plant list's upload button: the machine is picked in the form. Same checks as above. */
export async function uploadCertificateFor(state: State, fd: FormData): Promise<State> {
  return uploadPlantCertificate(String(fd.get("plant_id") ?? ""), state, fd);
}
