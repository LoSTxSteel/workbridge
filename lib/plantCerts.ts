import { adminClient } from "@/lib/supabase/admin";
import type { createClient } from "@/lib/supabase/server";
import { MAX_DOC_BYTES, safeDocName } from "@/lib/docs";

export const CERT_BUCKET = "job-documents"; // the same private bucket as job documents, under <business>/plant/<machine>/

/** Saves one certificate for a machine: the row first (the database checks who may), then the file. Returns an error, or null. */
export async function addPlantCertificate(
  supabase: Awaited<ReturnType<typeof createClient>>,
  businessId: string,
  plantId: string,
  kind: "test" | "inspection",
  file: File,
  expires: string,
  title = "",
): Promise<string | null> {
  if (file.size > MAX_DOC_BYTES) return "That file is over 4 MB. Try a smaller copy or a PDF.";
  if (expires && !/^\d{4}-\d{2}-\d{2}$/.test(expires)) return "Check the expiry date.";
  const name = safeDocName(file.name);
  if (!name) return "That type of file isn't allowed. Use a PDF or a photo.";
  const admin = adminClient();
  if (!admin) return "Uploads aren't set up on the server yet.";
  const path = `${businessId}/plant/${plantId}/${crypto.randomUUID()}-${name}`;
  const { data: row, error } = await supabase
    .from("plant_certificates")
    .insert({ business_id: businessId, plant_id: plantId, name: (title.trim() || file.name).slice(0, 200), path, size_bytes: file.size, content_type: file.type.slice(0, 100) || null, expires_on: expires || null, kind })
    .select("id")
    .single();
  if (error || !row) return "You can't add certificates to this machine.";
  const up = await admin.storage.from(CERT_BUCKET).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false });
  if (up.error) {
    await supabase.from("plant_certificates").delete().eq("id", row.id);
    return "The upload failed. Please try again.";
  }
  return null;
}
