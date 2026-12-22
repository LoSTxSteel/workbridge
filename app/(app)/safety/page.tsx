import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDate } from "@/lib/dates";
import { RIDDOR, riddorDue } from "@/lib/safety";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { deleteToolboxTalk, updateRiddor } from "./actions";
import { AccidentForm, ToolboxForm } from "./forms";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ukDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const ukWhen = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function SafetyPage() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!role || !business) notFound();
  const admin = role === "owner" || role === "admin";
  const staff = admin || role === "manager";
  const supabase = await createClient();
  const [jobsQ, accQ, talksQ, empQ] = await Promise.all([
    staff
      ? supabase.from("jobs").select("id, name").eq("archived", false).order("name")
      : supabase.from("my_assigned_jobs").select("id, name").order("name"),
    supabase.from("accidents").select("*").order("happened_at", { ascending: false }).limit(200), // admins get all; others only what they reported
    supabase.from("toolbox_talks").select("id, topic, notes, given_on, given_by, job_id, toolbox_attendees(employee:employees(full_name))").order("given_on", { ascending: false }).limit(100),
    staff ? supabase.from("employees").select("id, full_name").eq("archived", false).neq("employment_status", "left").order("full_name") : Promise.resolve({ data: [] }),
  ]);
  const jobs = ((jobsQ.data ?? []) as Row[]).map((j) => ({ id: j.id as string, name: j.name as string }));
  const jobName = (id: string | null) => jobs.find((j) => j.id === id)?.name;
  const accidents = (accQ.data ?? []) as Row[];
  const talks = (talksQ.data ?? []) as Row[];
  const employees = ((empQ.data ?? []) as Row[]).map((e) => ({ id: e.id as string, name: e.full_name as string }));
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Health &amp; safety</h1>
        <p className="mt-1 text-sm text-slate-600">Accident book and toolbox talks. RAMS and site inductions are on each job{staff ? " (Safety tab)" : ", under My jobs"}.</p>
      </div>

      <Card title="Report an accident or near miss" subtitle="Record every accident, however small. Only owners and admins can see the accident book.">
        <AccidentForm jobs={jobs} showRiddor={admin} />
      </Card>

      <Card title={admin ? "Accident book" : "Accidents you reported"} subtitle={admin ? "Keep records for at least 3 years. Entries can't be deleted." : undefined}>
        <ul className="divide-y divide-slate-100">
          {accidents.map((a) => {
            const due = !a.riddor_reported_on ? riddorDue(a.riddor, ukDate(a.happened_at)) : null;
            return (
              <li key={a.id} id={`accident-${a.id}`} className="py-4 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-semibold text-slate-900">{a.injured_name}{!a.injured_is_worker && <span className="font-normal text-slate-500"> (member of the public)</span>}</p>
                  <p className="text-slate-500">{ukWhen(a.happened_at)}{jobName(a.job_id) ? ` · ${jobName(a.job_id)}` : ""}{a.location ? ` · ${a.location}` : ""}</p>
                </div>
                <p className="mt-1 whitespace-pre-line text-slate-700">{a.what_happened}</p>
                {(a.injury || a.first_aid || a.witnesses) && (
                  <dl className="mt-2 grid gap-x-4 gap-y-1 text-slate-600 sm:grid-cols-3">
                    {a.injury && <div><dt className="text-xs font-semibold uppercase text-slate-400">Injury</dt><dd>{a.injury}</dd></div>}
                    {a.first_aid && <div><dt className="text-xs font-semibold uppercase text-slate-400">First aid</dt><dd>{a.first_aid}</dd></div>}
                    {a.witnesses && <div><dt className="text-xs font-semibold uppercase text-slate-400">Witnesses</dt><dd>{a.witnesses}</dd></div>}
                  </dl>
                )}
                {a.reporter_name && <p className="mt-1 text-xs text-slate-400">Reported by {a.reporter_name}</p>}
                {admin && (
                  <form action={updateRiddor.bind(null, a.id)} className="mt-3 flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 p-3">
                    <label className="text-xs font-medium text-slate-600">RIDDOR
                      <select name="riddor" defaultValue={a.riddor} className="mt-1 block max-w-xs rounded-md border border-slate-300 bg-card px-2 py-1.5 text-sm">{Object.entries(RIDDOR).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
                    </label>
                    <label className="text-xs font-medium text-slate-600">Reported to the HSE on
                      <input type="date" name="reported_on" defaultValue={a.riddor_reported_on ?? ""} max={today} className="mt-1 block rounded-md border border-slate-300 bg-card px-2 py-1.5 text-sm" />
                    </label>
                    <SubmitButton className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-white">Save</SubmitButton>
                    {due && <p className={`text-sm font-semibold ${due < today ? "text-red-600" : "text-amber-700"}`}>Report to the HSE by {formatDate(new Date(`${due}T00:00:00`))}. <a href="https://www.hse.gov.uk/riddor/report.htm" target="_blank" rel="noopener" className="underline">Report online</a></p>}
                  </form>
                )}
              </li>
            );
          })}
          {accidents.length === 0 && <li className="py-4 text-sm text-slate-500">No accidents recorded.</li>}
        </ul>
      </Card>

      {staff && (
        <Card title="Record a toolbox talk" subtitle="Pick a ready-made topic or write your own, then tick who was there.">
          <ToolboxForm jobs={jobs} employees={employees} by={me!.member!.full_name} />
        </Card>
      )}

      <Card title={staff ? "Toolbox talks" : "Toolbox talks you attended"}>
        <ul className="divide-y divide-slate-100">
          {talks.map((t) => (
            <li key={t.id} className="py-4 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">{t.topic}</p>
                  <p className="text-slate-500">{formatDate(new Date(`${t.given_on}T00:00:00`))}{t.given_by ? ` · by ${t.given_by}` : ""}{jobName(t.job_id) ? ` · ${jobName(t.job_id)}` : ""}</p>
                </div>
                {staff && (
                  <form action={deleteToolboxTalk.bind(null, t.id)}>
                    <SubmitButton aria-label={`Delete the talk on ${t.topic}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><Trash2 className="h-4 w-4" /></SubmitButton>
                  </form>
                )}
              </div>
              {t.notes && <p className="mt-1 whitespace-pre-line text-slate-700">{t.notes}</p>}
              {staff && <p className="mt-1 text-slate-600">Attended: {((t.toolbox_attendees ?? []) as Row[]).map((a) => a.employee?.full_name).filter(Boolean).join(", ") || "nobody recorded"}</p>}
            </li>
          ))}
          {talks.length === 0 && <li className="py-4 text-sm text-slate-500">No toolbox talks yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
