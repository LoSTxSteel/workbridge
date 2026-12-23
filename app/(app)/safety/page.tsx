import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CheckCircle2, ChevronRight, ClipboardPen, Download, Plus, Trash2 } from "lucide-react";
import { Badge, Card, Stat, type Tone } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDate } from "@/lib/dates";
import { docStatus, RIDDOR, riddorDue, SAFETY_KINDS, type DocStatus, type SafetyKind } from "@/lib/safety";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { deleteToolboxTalk, updateRiddor } from "./actions";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const ukDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Europe/London" });
const ukWhen = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const day = (d: string) => formatDate(new Date(`${d}T00:00:00`));
const KINDS = Object.keys(SAFETY_KINDS) as SafetyKind[];

function StatusBadge({ s }: { s: DocStatus }) {
  const [tone, text]: [Tone, string] =
    s.state === "missing" ? ["red", "Not written"] :
    s.state === "no_team" ? ["grey", "Nobody on job"] :
    s.state === "done" ? ["green", `All ${s.total} signed`] : ["amber", `${s.signed} of ${s.total} signed`];
  return <Badge tone={tone}>{text}</Badge>;
}

export default async function SafetyPage({ searchParams }: { searchParams: Promise<{ tab?: string; done?: string }> }) {
  const { tab: tabParam, done } = await searchParams;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!role || !business) notFound();
  const admin = role === "owner" || role === "admin";
  const staff = admin || role === "manager";
  const tabs: [string, string][] = staff
    ? [["overview", "Overview"], ["accidents", admin ? "Accident book" : "Accidents you reported"], ["talks", "Toolbox talks"], ["rams", "RAMS & inductions"]]
    : [["overview", "Overview"], ["accidents", "My reports"], ["talks", "My toolbox talks"]];
  const tab = tabs.some(([t]) => t === tabParam) ? tabParam! : "overview";

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [jobsQ, accQ, talksQ, docsQ, signQ, teamQ, empQ] = await Promise.all([
    staff
      ? supabase.from("jobs").select("id, name").eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).order("name")
      : supabase.from("my_assigned_jobs").select("id, name").order("name"),
    supabase.from("accidents").select("*").order("happened_at", { ascending: false }).limit(200), // admins get all; others only what they reported
    supabase.from("toolbox_talks").select("id, topic, notes, given_on, given_by, job_id, toolbox_attendees(employee:employees(full_name))").order("given_on", { ascending: false }).limit(100),
    supabase.from("safety_docs").select("id, job_id, kind, version"),
    supabase.from("safety_signoffs").select("safety_doc_id, version, employee_id"),
    staff ? supabase.from("job_assignments").select("job_id, employee_id") : Promise.resolve({ data: [] }),
    supabase.from("employees").select("id").eq("business_id", business.id).eq("user_id", user?.id ?? "").maybeSingle(),
  ]);
  const jobs = (jobsQ.data ?? []) as { id: string; name: string }[];
  const jobName = (id: string | null) => jobs.find((j) => j.id === id)?.name;
  const accidents = (accQ.data ?? []) as Row[];
  const talks = (talksQ.data ?? []) as Row[];
  const docs = (docsQ.data ?? []) as { id: string; job_id: string; kind: SafetyKind; version: number }[];
  const signoffs = (signQ.data ?? []) as { safety_doc_id: string; version: number; employee_id: string }[];
  const myEmp = (empQ.data as { id: string } | null)?.id ?? null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

  // Per active job: how its RAMS and induction stand.
  const team = (jobId: string) => ((teamQ.data ?? []) as { job_id: string; employee_id: string }[]).filter((a) => a.job_id === jobId).map((a) => a.employee_id);
  const jobRows = jobs.map((j) => ({ ...j, status: Object.fromEntries(KINDS.map((k) => [k, docStatus(team(j.id), docs.find((d) => d.job_id === j.id && d.kind === k), signoffs)])) as Record<SafetyKind, DocStatus> }));
  const riddorOpen = accidents.map((a) => ({ a, due: a.riddor_reported_on ? null : riddorDue(a.riddor, ukDate(a.happened_at)) })).filter((x) => x.due);
  const unsignedPeople = jobRows.reduce((n, j) => n + KINDS.reduce((m, k) => m + (j.status[k].state === "partial" ? j.status[k].total - j.status[k].signed : 0), 0), 0);
  const toSign = docs.filter((d) => myEmp && !signoffs.some((s) => s.safety_doc_id === d.id && s.version === d.version && s.employee_id === myEmp));
  const monthStart = `${today.slice(0, 8)}01`;

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Health &amp; safety</h1>
          <p className="mt-1 text-sm text-slate-600">Accidents, toolbox talks, RAMS and site inductions in one place.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/safety/report" className="inline-flex items-center gap-2 rounded-md bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-500"><AlertTriangle className="h-4 w-4" aria-hidden />Report an accident</Link>
          {staff && <Link href="/safety/talk" className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"><Plus className="h-4 w-4" aria-hidden />Record a toolbox talk</Link>}
        </div>
      </div>

      {done && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4" aria-hidden />{done === "talk" ? "Toolbox talk saved." : "Accident reported. Thank you. A manager will follow it up."}
        </p>
      )}

      <nav aria-label="Health and safety sections" className="flex gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
        {tabs.map(([t, label]) => (
          <Link key={t} href={t === "overview" ? "/safety" : `/safety?tab=${t}`} aria-current={t === tab ? "page" : undefined}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium ${t === tab ? "bg-slate-900 text-card" : "text-slate-600 hover:text-slate-900"}`}>{label}</Link>
        ))}
      </nav>

      {tab === "overview" && staff && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {admin && <Stat label="HSE reports due" value={riddorOpen.length} tone={riddorOpen.some((x) => x.due! < today) ? "red" : riddorOpen.length ? "amber" : undefined} />}
            <Stat label="Jobs without RAMS" value={jobRows.filter((j) => j.status.rams.state === "missing").length} tone={jobRows.some((j) => j.status.rams.state === "missing") ? "amber" : undefined} />
            <Stat label="Signatures still needed" value={unsignedPeople} tone={unsignedPeople ? "amber" : undefined} />
            <Stat label="Toolbox talks this month" value={talks.filter((t) => t.given_on >= monthStart).length} />
          </div>
          <Card title="Needs attention">
            <ul className="divide-y divide-slate-100">
              {riddorOpen.map(({ a, due }) => (
                <li key={a.id}><Link href={`/safety?tab=accidents#accident-${a.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-brand-600">
                  <span><span className="font-semibold text-slate-900">Report accident to the HSE</span><span className="text-slate-500"> · {a.injured_name}, {day(ukDate(a.happened_at))}</span></span>
                  <span className="flex items-center gap-2"><Badge tone={due! < today ? "red" : "amber"}>Due {day(due!)}</Badge><ChevronRight className="h-4 w-4 text-slate-400" aria-hidden /></span>
                </Link></li>
              ))}
              {jobRows.filter((j) => KINDS.some((k) => j.status[k].state === "missing" || j.status[k].state === "partial")).map((j) => (
                <li key={j.id}><Link href={`/jobs/${j.id}?tab=safety`} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm hover:text-brand-600">
                  <span className="font-semibold text-slate-900">{j.name}</span>
                  <span className="flex flex-wrap items-center gap-2">
                    {KINDS.map((k) => <span key={k} className="inline-flex items-center gap-1 text-xs text-slate-500">{SAFETY_KINDS[k].label}<StatusBadge s={j.status[k]} /></span>)}
                    <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
                  </span>
                </Link></li>
              ))}
              {riddorOpen.length === 0 && jobRows.every((j) => KINDS.every((k) => j.status[k].state === "done" || j.status[k].state === "no_team")) && (
                <li className="flex items-center gap-2 py-3 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" aria-hidden />Everything is up to date.</li>
              )}
            </ul>
          </Card>
        </>
      )}

      {tab === "overview" && !staff && (
        <Card title="To read and sign" subtitle="RAMS and site inductions for the jobs you're on">
          <ul className="divide-y divide-slate-100">
            {toSign.map((d) => (
              <li key={d.id}><Link href="/my-jobs" className="flex items-center justify-between gap-3 py-3 text-sm hover:text-brand-600">
                <span><span className="font-semibold text-slate-900">{SAFETY_KINDS[d.kind].label}</span><span className="text-slate-500"> · {jobName(d.job_id) ?? "Job"}</span></span>
                <span className="flex items-center gap-2"><Badge tone="amber">Sign now</Badge><ChevronRight className="h-4 w-4 text-slate-400" aria-hidden /></span>
              </Link></li>
            ))}
            {toSign.length === 0 && <li className="flex items-center gap-2 py-3 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" aria-hidden />Nothing to sign. You&apos;re up to date.</li>}
          </ul>
        </Card>
      )}

      {tab === "accidents" && (
        <Card title={admin ? "Accident book" : "Accidents you reported"} subtitle={admin ? "Keep records for at least 3 years. Entries can't be deleted. Tap one to see it in full." : "Tap one to see it in full."}>
          {admin && <a href="/safety/export/accidents" className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-4 w-4" aria-hidden />Download accident book (PDF)</a>}
          <ul className="divide-y divide-slate-100">
            {accidents.map((a) => {
              const due = a.riddor_reported_on ? null : riddorDue(a.riddor, ukDate(a.happened_at));
              const [tone, text]: [Tone, string] = a.riddor_reported_on ? ["green", "Reported to HSE"] : due ? [due < today ? "red" : "amber", `HSE report due ${day(due)}`] : a.riddor === "unsure" ? ["grey", "RIDDOR: not decided"] : ["grey", "Not reportable"];
              return (
                <li key={a.id} id={`accident-${a.id}`}>
                  <details className="group py-3">
                    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="min-w-0">
                        <span className="font-semibold text-slate-900">{a.injured_name}</span>
                        <span className="text-slate-500"> · {ukWhen(a.happened_at)}{jobName(a.job_id) ? ` · ${jobName(a.job_id)}` : ""}</span>
                        {a.injury && <span className="block truncate text-slate-600">{a.injury}</span>}
                      </span>
                      <span className="flex items-center gap-2">{admin && <Badge tone={tone}>{text}</Badge>}<ChevronRight className="h-4 w-4 text-slate-400 transition group-open:rotate-90" aria-hidden /></span>
                    </summary>
                    <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-4 text-sm">
                      <p className="whitespace-pre-line text-slate-800">{a.what_happened}</p>
                      <dl className="grid gap-x-4 gap-y-2 text-slate-700 sm:grid-cols-2">
                        {a.location && <div><dt className="text-xs font-semibold uppercase text-slate-400">Where</dt><dd>{a.location}</dd></div>}
                        <div><dt className="text-xs font-semibold uppercase text-slate-400">Person hurt</dt><dd>{a.injured_is_worker ? "A worker" : "Member of the public"}</dd></div>
                        {a.first_aid && <div><dt className="text-xs font-semibold uppercase text-slate-400">Treatment</dt><dd>{a.first_aid}</dd></div>}
                        {a.witnesses && <div><dt className="text-xs font-semibold uppercase text-slate-400">Witnesses</dt><dd>{a.witnesses}</dd></div>}
                        {a.reporter_name && <div><dt className="text-xs font-semibold uppercase text-slate-400">Reported by</dt><dd>{a.reporter_name}</dd></div>}
                      </dl>
                      {admin && (
                        <form action={updateRiddor.bind(null, a.id)} className="flex flex-wrap items-end gap-3 border-t border-slate-200 pt-3">
                          <label className="text-xs font-medium text-slate-600">Reportable to the HSE (RIDDOR)?
                            <select name="riddor" defaultValue={a.riddor} className="mt-1 block max-w-xs rounded-md border border-slate-300 bg-card px-2 py-1.5 text-sm">{Object.entries(RIDDOR).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
                          </label>
                          <label className="text-xs font-medium text-slate-600">Date reported to the HSE
                            <input type="date" name="reported_on" defaultValue={a.riddor_reported_on ?? ""} max={today} className="mt-1 block rounded-md border border-slate-300 bg-card px-2 py-1.5 text-sm" />
                          </label>
                          <SubmitButton className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-card hover:bg-slate-700">Save</SubmitButton>
                          {due && <a href="https://www.hse.gov.uk/riddor/report.htm" target="_blank" rel="noopener" className="text-sm font-semibold text-brand-600 underline">Report on the HSE website</a>}
                        </form>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
            {accidents.length === 0 && <li className="py-4 text-sm text-slate-500">No accidents recorded.</li>}
          </ul>
        </Card>
      )}

      {tab === "talks" && (
        <Card title={staff ? "Toolbox talks" : "Toolbox talks you attended"} subtitle="Tap one to see the points covered.">
          {staff && <a href="/safety/export/talks" className="mb-3 inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-4 w-4" aria-hidden />Download talk register (PDF)</a>}
          <ul className="divide-y divide-slate-100">
            {talks.map((t) => {
              const names = ((t.toolbox_attendees ?? []) as Row[]).map((a) => a.employee?.full_name).filter(Boolean) as string[];
              return (
                <li key={t.id}>
                  <details className="group py-3">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm">
                      <span><span className="font-semibold text-slate-900">{t.topic}</span><span className="text-slate-500"> · {day(t.given_on)}{jobName(t.job_id) ? ` · ${jobName(t.job_id)}` : ""}</span></span>
                      <span className="flex items-center gap-2">{staff && <Badge tone="grey">{names.length} attended</Badge>}<ChevronRight className="h-4 w-4 text-slate-400 transition group-open:rotate-90" aria-hidden /></span>
                    </summary>
                    <div className="mt-3 space-y-2 rounded-lg bg-slate-50 p-4 text-sm">
                      {t.given_by && <p className="text-slate-600">Given by {t.given_by}</p>}
                      {t.notes && <p className="whitespace-pre-line text-slate-800">{t.notes}</p>}
                      {staff && <p className="text-slate-700"><span className="font-semibold">Attended:</span> {names.join(", ") || "nobody recorded"}</p>}
                      {staff && (
                        <form action={deleteToolboxTalk.bind(null, t.id)} className="pt-1">
                          <SubmitButton className="inline-flex items-center gap-1 text-sm font-medium text-red-600 hover:text-red-700"><Trash2 className="h-4 w-4" aria-hidden />Delete this talk</SubmitButton>
                        </form>
                      )}
                    </div>
                  </details>
                </li>
              );
            })}
            {talks.length === 0 && <li className="py-4 text-sm text-slate-500">No toolbox talks yet.{staff && <> <Link href="/safety/talk" className="font-semibold text-brand-600">Record the first one</Link>.</>}</li>}
          </ul>
        </Card>
      )}

      {tab === "rams" && staff && (
        <Card title="RAMS and site inductions" subtitle="Every open job. Open a job to write its RAMS or induction and see who has signed.">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs font-semibold uppercase text-slate-400"><th className="pb-2 pr-3">Job</th><th className="pb-2 pr-3">RAMS</th><th className="pb-2 pr-3">Site induction</th><th className="pb-2" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {jobRows.map((j) => (
                  <tr key={j.id}>
                    <td className="py-3 pr-3 font-medium text-slate-900">{j.name}</td>
                    <td className="py-3 pr-3"><StatusBadge s={j.status.rams} /></td>
                    <td className="py-3 pr-3"><StatusBadge s={j.status.induction} /></td>
                    <td className="py-3 text-right"><Link href={`/jobs/${j.id}?tab=safety`} className="inline-flex items-center gap-1 font-semibold text-brand-600 hover:text-brand-500"><ClipboardPen className="h-4 w-4" aria-hidden />Open</Link></td>
                  </tr>
                ))}
                {jobRows.length === 0 && <tr><td colSpan={4} className="py-4 text-slate-500">No open jobs.</td></tr>}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
