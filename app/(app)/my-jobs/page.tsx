import { Card } from "@/components/ui";
import { formatDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

type MyJob = { id: string; name: string; site_address: string | null; description: string | null; start_date: string | null; due_date: string | null; status: string; customer_name: string | null };
const STATUS: Record<string, string> = { planned: "Planned", in_progress: "In progress", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled" };
const day = (v: string | null) => (v ? formatDate(new Date(`${v}T00:00:00`)) : "—");

// Employees' home page: the jobs they're on (no prices or money; the database view leaves those out).
export default async function MyJobsPage() {
  const { data } = await (await createClient()).from("my_assigned_jobs").select("*").order("start_date", { nullsFirst: false });
  const jobs = (data ?? []) as MyJob[];
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">My jobs</h1>
      {jobs.length === 0 && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">You&apos;re not on any jobs yet. Your manager adds you to a job&apos;s team.</p>}
      {jobs.map((j) => (
        <Card key={j.id} title={j.name} subtitle={`${STATUS[j.status] ?? j.status}${j.customer_name ? ` · ${j.customer_name}` : ""}`}>
          <dl className="grid gap-2 px-5 pb-5 text-sm sm:grid-cols-3">
            <div className="sm:col-span-3"><dt className="text-slate-500">Site</dt><dd className="whitespace-pre-line text-slate-900">{j.site_address ?? "—"}</dd></div>
            <div><dt className="text-slate-500">Starts</dt><dd className="text-slate-900">{day(j.start_date)}</dd></div>
            <div><dt className="text-slate-500">Due</dt><dd className="text-slate-900">{day(j.due_date)}</dd></div>
            {j.description && <div className="sm:col-span-3"><dt className="text-slate-500">What&apos;s involved</dt><dd className="whitespace-pre-line text-slate-900">{j.description}</dd></div>}
          </dl>
        </Card>
      ))}
    </div>
  );
}
