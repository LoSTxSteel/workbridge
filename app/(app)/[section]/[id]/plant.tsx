import { Card } from "@/components/ui";
import { CertificateViewer, type Cert } from "@/components/CertificateViewer";
import { formatDate } from "@/lib/dates";
import { createClient, type Role } from "@/lib/supabase/server";
import { deletePlantCertificate, emailPlantCertificate } from "./plantActions";
import { UploadPlantCertificate } from "./PlantUpload";

/** Test certificates for a machine you own (LOLER, PUWER, service sheets). Click one to view, download, share or email it. */
export async function PlantExtras({ plantId, role }: { plantId: string; role: Role }) {
  const { data } = await (await createClient())
    .from("plant_certificates")
    .select("id, name, size_bytes, content_type, expires_on, created_at, kind")
    .eq("plant_id", plantId)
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
  const sections = [
    { kind: "test" as const, title: "Test certificates", subtitle: "Load tests, PUWER and service certificates." },
    { kind: "inspection" as const, title: "Inspection certificates", subtitle: "Thorough examination (LOLER) and inspection reports." },
  ];
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {sections.map((s) => (
        <Card key={s.kind} title={s.title} subtitle={`${s.subtitle} Click one to view it full size, download it or email it.`}>
          <CertificateViewer certs={certs.filter((c) => c.kind === s.kind)} canEdit={canEdit} removeAction={deletePlantCertificate.bind(null, plantId)} emailAction={emailPlantCertificate} />
          {canEdit && <div className="mt-5 border-t border-slate-100 pt-5"><UploadPlantCertificate plantId={plantId} kind={s.kind} /></div>}
        </Card>
      ))}
    </div>
  );
}
