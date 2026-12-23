import { reportPdf, pdfResponse, type Block } from "@/lib/reportPdf";
import { SAFETY_KINDS, type SafetyKind, type Section } from "@/lib/safety";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// A job's RAMS or site induction with its sign-off sheet (current version), for a principal contractor or inspector. Managers and above.
export async function GET(_: Request, { params }: { params: Promise<{ docId: string }> }) {
  const { docId } = await params;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!isUuid(docId) || !me?.member?.business || !role || role === "employee") return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { data: doc } = await supabase.from("safety_docs").select("id, job_id, kind, title, sections, version, updated_at, job:jobs(name, site_address)").eq("id", docId).maybeSingle();
  if (!doc) return new Response("Not found", { status: 404 });
  const [teamQ, signQ] = await Promise.all([
    supabase.from("job_assignments").select("employee:employees(id, full_name)").eq("job_id", doc.job_id),
    supabase.from("safety_signoffs").select("employee_id, version, signed_name, signed_at").eq("safety_doc_id", docId),
  ]);
  const team = ((teamQ.data ?? []) as unknown as { employee: { id: string; full_name: string } | null }[]).flatMap((t) => (t.employee ? [t.employee] : []));
  const signs = (signQ.data ?? []) as { employee_id: string; version: number; signed_name: string; signed_at: string }[];
  const jobInfo = doc.job as unknown as { name: string; site_address: string | null } | null;
  const label = SAFETY_KINDS[doc.kind as SafetyKind].label;
  const current = signs.filter((s) => s.version === doc.version);
  const blocks: Block[] = [
    { kv: [["Job", jobInfo?.name ?? ""], ["Site", jobInfo?.site_address ?? ""], ["Version", `${doc.version}, updated ${when(doc.updated_at)}`]] },
    ...((doc.sections ?? []) as Section[]).flatMap((s): Block[] => [{ h: s.heading }, { p: s.text }]),
    { h: `Sign-off sheet (version ${doc.version})` },
    { p: "Each person ticked \"I have read and understood this, and I will follow it\" and typed their name, while logged in to their own Worksbridge account.", muted: true },
    { table: { cols: [{ label: "Name", w: 2 }, { label: "Signed as", w: 2 }, { label: "Signed", w: 1.6 }],
      rows: [
        ...team.map((e) => { const s = current.find((x) => x.employee_id === e.id); return [e.full_name, s?.signed_name ?? "NOT SIGNED", s ? when(s.signed_at) : ""]; }),
        ...current.filter((s) => !team.some((e) => e.id === s.employee_id)).map((s) => [`${s.signed_name} (no longer on the job)`, s.signed_name, when(s.signed_at)]),
      ] } },
  ];
  const bytes = await reportPdf({ title: `${label}: ${doc.title}`, subtitle: jobInfo?.name ?? "", firm: me.member.business.name, blocks });
  return pdfResponse(bytes, `${label} ${jobInfo?.name ?? ""} v${doc.version}`);
}
