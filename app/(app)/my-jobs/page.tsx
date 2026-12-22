import { Card } from "@/components/ui";
import { SiteDiary } from "@/components/SiteDiary";
import { formatDate } from "@/lib/dates";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { MySafety } from "@/components/JobSafety";

type MyJob = { id: string; name: string; site_address: string | null; description: string | null; start_date: string | null; due_date: string | null; status: string; customer_name: string | null };
const STATUS: Record<string, string> = { planned: "Planned", in_progress: "In progress", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled" };
const day = (v: string | null) => (v ? formatDate(new Date(`${v}T00:00:00`)) : "—");

// Employees' home page: the jobs they're on (no prices or money; the database view leaves those out).
export default async function MyJobsPage() {
  const { data } = await (await createClient()).from("my_assigned_jobs").select("*").order("start_date", { nullsFirst: false });
  const jobs = (data ?? []) as MyJob[];
  // Only documents for jobs they're on come back (the database checks).
  const { data: docData } = await (await createClient()).from("job_documents").select("id, job_id, name").in("job_id", jobs.map((j) => j.id)).is("diary_id", null).order("created_at"); // diary photos show in the diary
  const docs = (docData ?? []) as { id: string; job_id: string; name: string }[];
  const me = await getCurrentMember();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: emp } = await supabase.from("employees").select("id").eq("business_id", me?.member?.business?.id ?? "").eq("user_id", user?.id ?? "").maybeSingle();
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold text-slate-900">My jobs</h1>
      {jobs.length === 0 && <p className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">You&apos;re not on any jobs yet. Your manager adds you to a job&apos;s team.</p>}
      {jobs.map((j) => (
        <Card key={j.id} title={j.name} subtitle={`${STATUS[j.status] ?? j.status}${j.customer_name ? ` · ${j.customer_name}` : ""}`}>
          <dl className="grid gap-2 text-sm sm:grid-cols-3">
            <div className="sm:col-span-3"><dt className="text-slate-500">Site</dt><dd className="whitespace-pre-line text-slate-900">{j.site_address ?? "—"}</dd></div>
            <div><dt className="text-slate-500">Starts</dt><dd className="text-slate-900">{day(j.start_date)}</dd></div>
            <div><dt className="text-slate-500">Due</dt><dd className="text-slate-900">{day(j.due_date)}</dd></div>
            {j.description && <div className="sm:col-span-3"><dt className="text-slate-500">What&apos;s involved</dt><dd className="whitespace-pre-line text-slate-900">{j.description}</dd></div>}
            {docs.some((d) => d.job_id === j.id) && (
              <div className="sm:col-span-3"><dt className="text-slate-500">Documents</dt>
                <dd><ul className="mt-1 space-y-1">{docs.filter((d) => d.job_id === j.id).map((d) => <li key={d.id}><a href={`/documents/${d.id}`} target="_blank" rel="noopener" className="font-medium text-brand-600 hover:text-brand-500">{d.name}</a></li>)}</ul></dd>
              </div>
            )}
          </dl>
          <details open className="mt-4 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand-600">RAMS and site induction</summary>
            <div className="mt-3"><MySafety jobId={j.id} employeeId={emp?.id ?? null} name={me?.member?.full_name ?? ""} /></div>
          </details>
          <details className="mt-4 border-t border-slate-100 pt-3">
            <summary className="cursor-pointer text-sm font-semibold text-brand-600">Site diary and photos</summary>
            <div className="mt-3"><SiteDiary jobId={j.id} canDelete={false} /></div>
          </details>
        </Card>
      ))}
    </div>
  );
}
