"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { createClient, getCurrentMember, inDemo, DEMO_REFUSAL } from "@/lib/supabase/server";
import { adminClient } from "@/lib/supabase/admin";
import { isUuid } from "@/lib/validate";
import { addPlantCertificate, CERT_BUCKET as BUCKET } from "@/lib/plantCerts";
import { withExt } from "@/lib/docs";

type State = { error?: string; ok?: string } | undefined;

/** Owners, admins and managers add an inspection certificate to a machine. The database checks who may; the file goes to private storage. */
export async function uploadPlantCertificate(plantId: string, _: State, fd: FormData): Promise<State> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const file = fd.get("file");
  const expires = String(fd.get("expires_on") ?? "");
  const kind = "inspection"; // only inspection certificates are offered now
  if (!isUuid(plantId) || !business) return { error: "Not found." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  const problem = await addPlantCertificate(await createClient(), business.id, { plant_id: plantId }, kind, file, expires, String(fd.get("title") ?? ""));
  if (problem) return { error: problem };
  revalidatePath(`/plant/${plantId}`);
  return { ok: `${file.name} uploaded.` };
}

/** The same for a kit item (harness, lanyard, slings…). */
export async function uploadKitCertificate(kitId: string, _: State, fd: FormData): Promise<State> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const business = (await getCurrentMember())?.member?.business;
  const file = fd.get("file");
  if (!isUuid(kitId) || !business) return { error: "Not found." };
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a file." };
  const problem = await addPlantCertificate(await createClient(), business.id, { kit_id: kitId }, "inspection", file, String(fd.get("expires_on") ?? ""), String(fd.get("title") ?? ""));
  if (problem) return { error: problem };
  revalidatePath(`/kit/${kitId}`);
  revalidatePath("/kit");
  return { ok: `${file.name} uploaded.` };
}

export async function deleteKitCertificate(kitId: string, certId: string) {
  if (!isUuid(kitId) || !isUuid(certId)) return;
  const { data } = await (await createClient()).from("plant_certificates").delete().eq("id", certId).select("path"); // the database checks who may
  const admin = adminClient();
  if (data?.[0]?.path && admin) await admin.storage.from(BUCKET).remove([data[0].path]);
  revalidatePath(`/kit/${kitId}`);
  revalidatePath("/kit");
}

export async function deletePlantCertificate(plantId: string, certId: string) {
  if (!isUuid(plantId) || !isUuid(certId)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("plant_certificates").delete().eq("id", certId).select("path"); // the database checks who may
  const admin = adminClient();
  if (data?.[0]?.path && admin) await admin.storage.from(BUCKET).remove([data[0].path]);
  revalidatePath(`/plant/${plantId}`);
}

/** For the Email button: a 7-day download link and a ready-written email, to open in the person's own mail app.
 *  The database decides who may (staff of this firm); each one is logged. */
export async function certificateMailto(certId: string): Promise<{ href: string } | { error: string }> {
  if (await inDemo()) return { error: DEMO_REFUSAL };
  const me = await getCurrentMember();
  const business = me?.member?.business;
  const admin = adminClient();
  if (!isUuid(certId) || !business || !admin) return { error: "Not found." };
  const supabase = await createClient();
  const { data: cert } = await supabase.from("plant_certificates").select("id, name, path, plant:plant(name, serial_number), kit:kit(name, serial_number)").eq("id", certId).maybeSingle();
  if (!cert) return { error: "Not found." };
  const { error: logError } = await supabase.from("certificate_emails").insert({ business_id: business.id, certificate_id: cert.id, sent_to: "own mail app (link)" });
  if (logError) return { error: "You can't send certificates for this business." };
  // A short link (no spaces or long tokens) so mail apps don't break it. The token is the permission; see app/c/[token].
  const token = randomBytes(24).toString("base64url");
  const { error: linkError } = await admin.from("certificate_links").insert({ token, business_id: business.id, certificate_id: cert.id, created_by: me?.userId, expires_at: new Date(Date.now() + 7 * 86_400_000).toISOString() });
  if (linkError) return { error: "Couldn't make a link. Please try again." };
  const link = `${process.env.URL ?? `https://${(await headers()).get("host")}`}/c/${token}`;
  const item = (cert.plant ?? cert.kit) as unknown as { name: string; serial_number: string | null } | null;
  const machine = item ? `${item.name}${item.serial_number ? ` (serial ${item.serial_number})` : ""}` : "the item";
  const subject = `Inspection certificate: ${machine}`;
  const body = `Hi,\n\nPlease find the inspection certificate for ${machine} here:\n${link}\n\n(The link works for 7 days.)\n\nKind regards,\n${business.name}`;
  return { href: `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}

/** The Owned plant list's upload button: the machine is picked in the form. Same checks as above. */
export async function uploadCertificateFor(state: State, fd: FormData): Promise<State> {
  return uploadPlantCertificate(String(fd.get("plant_id") ?? ""), state, fd);
}
