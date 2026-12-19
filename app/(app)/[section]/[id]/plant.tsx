import { Card } from "@/components/ui";
import { CertificateViewer, type Cert } from "@/components/CertificateViewer";
import { formatDate } from "@/lib/dates";
import { createClient, type Role } from "@/lib/supabase/server";
import { certificateMailto, deleteKitCertificate, deletePlantCertificate } from "./plantActions";
import { UploadPlantCertificate } from "./PlantUpload";

/** Inspection certificates for a machine you own (LOLER thorough examinations). Click one to view, download, share or email it. */
export async function PlantExtras({ plantId, kitId, role }: { plantId?: string; kitId?: string; role: Role }) {
  const { data } = await (await createClient())
    .from("plant_certificates")
    .select("id, name, size_bytes, content_type, expires_on, created_at, kind")
    .eq(kitId ? "kit_id" : "plant_id", kitId ?? plantId!)
    .order("created_at", { ascending: false });
  const today = new Date().toISOString().slice(0, 10);
  const certs: (Cert & { kind: string })[] = (data ?? []).map((c) => ({
    kind: c.kind,
    id: c.id,
    name: c.name,
    size_bytes: c.size_bytes,
    content_type: c.content_type,
    expires_on: c.expires_on,
    added: formatDate(new Date(c.created_at)),
    expiry: c.expires_on ? formatDate(new Date(`${c.expires_on}T00:00:00`)) : null,
    overdue: Boolean(c.expires_on && c.expires_on < today),
  }));
  const canEdit = role !== "employee"; // the database checks this too
  return (
    <div id="certificates" className="scroll-mt-20">
    <Card title="Inspection certificates" subtitle={`${kitId ? "Inspection reports for this item" : "Thorough examination (LOLER) and inspection reports"}. Select one to view it full size, download it or email it.`}>
      <CertificateViewer certs={certs} canEdit={canEdit} removeAction={kitId ? deleteKitCertificate.bind(null, kitId) : deletePlantCertificate.bind(null, plantId!)} mailAction={certificateMailto} />
      {canEdit && <div className="mt-5 border-t border-slate-100 pt-5"><UploadPlantCertificate plantId={plantId} kitId={kitId} kind="inspection" /></div>}
    </Card>
    </div>
  );
}
