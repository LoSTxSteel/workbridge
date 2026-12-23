import { reportPdf, pdfResponse, type Block } from "@/lib/reportPdf";
import { RIDDOR, riddorDue } from "@/lib/safety";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const ukDay = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// The accident book as a PDF, for an HSE inspector, insurer or principal contractor. Owners and admins only (health data).
export async function GET() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!me?.member?.business || (role !== "owner" && role !== "admin")) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const [accQ, jobsQ] = await Promise.all([
    supabase.from("accidents").select("*").order("happened_at", { ascending: false }),
    supabase.from("jobs").select("id, name"),
  ]);
  const job = (id: string | null) => (jobsQ.data ?? []).find((j) => j.id === id)?.name ?? "";
  const rows = (accQ.data ?? []) as Record<string, string | boolean | null>[];
  const blocks: Block[] = [{ p: `${rows.length} ${rows.length === 1 ? "entry" : "entries"}, newest first. Keep accident records for at least 3 years.`, muted: true }];
  for (const a of rows) {
    const day = new Date(String(a.happened_at)).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
    const due = a.riddor_reported_on ? null : riddorDue(String(a.riddor), day);
    blocks.push(
      { h: `${when(String(a.happened_at))} · ${a.injured_name}` },
      { kv: [
        ["Person hurt", `${a.injured_name} (${a.injured_is_worker ? "worker" : "member of the public"})`],
        ["Job or site", [job(a.job_id as string | null), a.location].filter(Boolean).join(" · ")],
        ["What happened", String(a.what_happened)],
        ["Injury", String(a.injury ?? "")],
        ["Treatment", String(a.first_aid ?? "")],
        ["Witnesses", String(a.witnesses ?? "")],
        ["Reported by", String(a.reporter_name ?? "")],
        ["RIDDOR", `${RIDDOR[String(a.riddor)]?.label ?? a.riddor}${a.riddor_reported_on ? `. Reported to the HSE on ${ukDay(String(a.riddor_reported_on))}` : due ? `. Report to the HSE by ${ukDay(due)}` : ""}`],
      ] },
    );
  }
  const bytes = await reportPdf({ title: "Accident book", subtitle: `printed ${new Date().toLocaleDateString("en-GB")}`, firm: me.member.business.name, blocks });
  return pdfResponse(bytes, `Accident book ${me.member.business.name}`);
}
