import { reportPdf, pdfResponse, type Block } from "@/lib/reportPdf";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// The toolbox talk register: every talk, what it covered and who attended. Managers and above.
export async function GET() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!me?.member?.business || !role || role === "employee") return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const [talksQ, jobsQ] = await Promise.all([
    supabase.from("toolbox_talks").select("topic, notes, given_on, given_by, job_id, toolbox_attendees(employee:employees(full_name))").order("given_on", { ascending: false }),
    supabase.from("jobs").select("id, name"),
  ]);
  const talks = (talksQ.data ?? []) as unknown as { topic: string; notes: string; given_on: string; given_by: string; job_id: string | null; toolbox_attendees: { employee: { full_name: string } | null }[] }[];
  const job = (id: string | null) => (jobsQ.data ?? []).find((j) => j.id === id)?.name ?? "";
  const blocks: Block[] = [
    { table: { cols: [{ label: "Date", w: 1.1 }, { label: "Topic", w: 2.2 }, { label: "Job", w: 1.6 }, { label: "Given by", w: 1.2 }, { label: "Attended", w: 0.8 }],
      rows: talks.map((t) => [day(t.given_on), t.topic, job(t.job_id), t.given_by, String(t.toolbox_attendees.length)]) } },
  ];
  for (const t of talks) {
    blocks.push({ h: `${day(t.given_on)} · ${t.topic}` });
    if (t.notes) blocks.push({ p: t.notes });
    blocks.push({ kv: [["Attended", t.toolbox_attendees.map((a) => a.employee?.full_name).filter(Boolean).join(", ") || "Nobody recorded"]] });
  }
  const bytes = await reportPdf({ title: "Toolbox talk register", subtitle: `${talks.length} talks`, firm: me.member.business.name, blocks });
  return pdfResponse(bytes, `Toolbox talk register ${me.member.business.name}`);
}
