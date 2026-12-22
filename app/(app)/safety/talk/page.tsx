import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { ToolboxForm } from "../forms";

export default async function RecordTalkPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!role || role === "employee") notFound();
  const supabase = await createClient();
  const [jobsQ, empQ, teamQ] = await Promise.all([
    supabase.from("jobs").select("id, name").eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).order("name"),
    supabase.from("employees").select("id, full_name").eq("archived", false).neq("employment_status", "left").order("full_name"),
    supabase.from("job_assignments").select("job_id, employee_id"),
  ]);
  const teams: Record<string, string[]> = {};
  for (const a of (teamQ.data ?? []) as { job_id: string; employee_id: string }[]) (teams[a.job_id] ??= []).push(a.employee_id);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/safety?tab=talks" className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900"><ArrowLeft className="h-4 w-4" aria-hidden />Toolbox talks</Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Record a toolbox talk</h1>
        <p className="mt-1 text-sm text-slate-600">Pick a topic, choose the job, then tick who was there.</p>
      </div>
      <ToolboxForm jobs={(jobsQ.data ?? []) as { id: string; name: string }[]} employees={((empQ.data ?? []) as { id: string; full_name: string }[]).map((e) => ({ id: e.id, name: e.full_name }))} teams={teams} by={me!.member!.full_name} />
    </div>
  );
}
