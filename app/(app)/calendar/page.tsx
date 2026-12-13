import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react";
import { isoDay, monthWeeks, onDay, shift, weekBars, weekStart } from "@/lib/calendar";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { LEAVE_KINDS } from "@/lib/leave";

type Job = {
  id: string; name: string; status: string; start_date: string | null; due_date: string | null;
  job_assignments: { employee: { full_name: string } | null }[];
  job_vehicles: { off_job_on: string | null; vehicle: { registration: string } | null; hire: { machine: string } | null }[];
};
type Due = { source_key: string; category: string; title: string; href: string; due_date: string };
type Person = { id: string; full_name: string; job_assignments: { job_id: string }[] };
type Leave = { id: string; employee_id: string; start_date: string; end_date: string; kind: string; employee: { full_name: string } | null };
// Jobs and approved leave share the bar layout; leave is just a bar with its own colour.
type Bar = { id: string; name: string; status: string; start_date: string | null; due_date: string | null; href: string; team: string[] };
type View = "month" | "week" | "team";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const OPEN = ["planned", "in_progress", "on_hold"];
const BAR: Record<string, string> = {
  in_progress: "bg-brand-600 text-white",
  planned: "bg-sky-100 text-sky-900 ring-1 ring-inset ring-sky-300",
  on_hold: "bg-amber-100 text-amber-900 ring-1 ring-inset ring-amber-300",
  leave: "bg-violet-100 text-violet-900 ring-1 ring-inset ring-violet-300",
};
const MAX_LANES = 3; // month cells stay readable; the rest is one click away in Week view
const fmt = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", o);

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string }> }) {
  const me = await getCurrentMember();
  if (!me?.member) notFound();
  const staff = me.member.role !== "employee";
  const sp = await searchParams;
  const view: View = sp.view === "week" || (sp.view === "team" && staff) ? sp.view : "month";
  const today = isoDay(new Date());
  const anchor = sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : today;
  const weeks = view === "month" ? monthWeeks(anchor) : [weekStart(anchor)];
  const from = weeks[0];
  const to = shift(weeks[weeks.length - 1], 6);
  const month = anchor.slice(0, 7);

  const supabase = await createClient();
  const [jobsQ, dueQ, peopleQ, unschedQ, leaveQ] = await Promise.all([
    // Team members: their own jobs plus ones a manager shared with the team (names and dates only), and their own ticket expiries.
    !staff ? supabase.from("team_calendar_jobs").select("id, name, status, start_date, due_date").in("status", OPEN).lte("start_date", to).or(`due_date.gte.${from},due_date.is.null`).limit(500) :
    supabase.from("jobs")
      .select("id, name, status, start_date, due_date, job_assignments(employee:employees(full_name)), job_vehicles(off_job_on, vehicle:vehicles(registration), hire:hires(machine))")
      .eq("archived", false).in("status", OPEN).lte("start_date", to).or(`due_date.gte.${from},due_date.is.null`).order("start_date").limit(500),
    !staff ? supabase.from("employee_certificates").select("id, name, expires_on").gte("expires_on", from).lte("expires_on", to).then((r) => ({ data: (r.data ?? []).map((c) => ({ source_key: `cert:${c.id}`, category: "Your ticket", title: `${c.name} expires`, href: "/reminders", due_date: c.expires_on })) })) :
    view === "team" ? Promise.resolve({ data: [] }) : supabase.from("due_items").select("source_key, category, title, href, due_date").gte("due_date", from).lte("due_date", to).order("due_date").limit(500),
    view === "team" ? supabase.from("employees").select("id, full_name, job_assignments(job_id)").eq("archived", false).neq("employment_status", "left").order("full_name") : Promise.resolve({ data: [] }),
    staff ? supabase.from("jobs").select("id", { count: "exact", head: true }).eq("archived", false).in("status", OPEN).is("start_date", null) : Promise.resolve({ count: 0 }),
    supabase.from("leave_requests").select("id, employee_id, start_date, end_date, kind, employee:employees(full_name)").eq("status", "approved").lte("start_date", to).gte("end_date", from).limit(500),
  ]);
  const leave = (leaveQ.data ?? []) as unknown as Leave[];
  const jobs = ((jobsQ.data ?? []) as unknown as Job[]).map((j) => ({ ...j, job_assignments: j.job_assignments ?? [], job_vehicles: j.job_vehicles ?? [] }));
  const due = (dueQ.data ?? []) as Due[];
  const people = (peopleQ.data ?? []) as unknown as Person[];
  const unscheduled = unschedQ.count ?? 0;
  const items: Bar[] = [
    ...jobs.map((j) => ({ id: j.id, name: j.name, status: j.status, start_date: j.start_date, due_date: j.due_date, href: staff ? `/jobs/${j.id}` : "/my-jobs", team: j.job_assignments.flatMap((a) => (a.employee ? [a.employee.full_name.split(" ")[0]] : [])) })),
    ...leave.map((l) => ({ id: l.id, name: `${l.employee?.full_name ?? "Someone"}: ${LEAVE_KINDS[l.kind] ?? "Leave"}`, status: "leave", start_date: l.start_date, due_date: l.end_date, href: "/leave", team: [] })),
  ];

  const step = view === "month" ? (n: number) => { const d = new Date(`${month}-01T00:00:00`); d.setMonth(d.getMonth() + n); return isoDay(d); } : (n: number) => shift(weeks[0], 7 * n);
  const title = view === "month" ? fmt(anchor, { month: "long", year: "numeric" }) : `${fmt(from, { day: "numeric", month: "short" })} – ${fmt(to, { day: "numeric", month: "short", year: "numeric" })}`;
  const href = (v: View, d: string) => `/calendar?view=${v}&date=${d}`;
  const pill = "rounded-full px-3 py-1.5 text-sm font-medium";
  const btn = "inline-flex h-9 items-center justify-center rounded-full border border-slate-300 bg-card px-3 text-sm font-medium text-slate-700 hover:bg-slate-50";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Calendar view" className="flex rounded-full bg-slate-100 p-1">
            {((staff ? ["month", "week", "team"] : ["month", "week"]) as View[]).map((v) => (
              <Link key={v} href={href(v, anchor)} aria-current={v === view ? "page" : undefined} className={`${pill} ${v === view ? "bg-slate-900 text-card" : "text-slate-600 hover:text-slate-900"}`}>
                {v[0].toUpperCase() + v.slice(1)}
              </Link>
            ))}
          </nav>
          <Link href={href(view, step(-1))} className={btn} aria-label={`Previous ${view === "month" ? "month" : "week"}`}><ChevronLeft className="h-4 w-4" aria-hidden /></Link>
          <Link href={href(view, today)} className={btn}>Today</Link>
          <Link href={href(view, step(1))} className={btn} aria-label={`Next ${view === "month" ? "month" : "week"}`}><ChevronRight className="h-4 w-4" aria-hidden /></Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-brand-600" />In progress</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-sky-200 ring-1 ring-sky-300" />Planned</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-amber-100 ring-1 ring-amber-300" />On hold</span>
        <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-violet-100 ring-1 ring-violet-300" />Leave</span>
        {view !== "team" && <span className="flex items-center gap-1.5"><span className="flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-red-600"><AlertTriangle className="h-2.5 w-2.5 text-white" aria-hidden /></span>Something due</span>}
        {unscheduled > 0 && <Link href="/jobs" className="font-medium text-amber-700 underline">{unscheduled} open job{unscheduled === 1 ? "" : "s"} with no start date</Link>}
      </div>

      {view === "team" ? (
        <TeamGrid days={Array.from({ length: 7 }, (_, i) => shift(from, i))} people={people} jobs={jobs} leave={leave} today={today} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-card">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
            {DAYS.map((d) => <div key={d} className="px-2 py-2">{d}</div>)}
          </div>
          {weeks.map((monday) => {
            const days = Array.from({ length: 7 }, (_, i) => shift(monday, i));
            const bars = weekBars(items, monday);
            const shown = view === "month" ? bars.filter((b) => b.lane < MAX_LANES) : bars;
            const lanes = Math.max(view === "month" ? 1 : 2, ...shown.map((b) => b.lane + 1));
            return (
              <div key={monday} className="relative border-b border-slate-100 last:border-b-0">
                {/* day cells: numbers, due dots and (week view) the due list */}
                <div className="grid grid-cols-7">
                  {days.map((day) => {
                    const dayDue = due.filter((d) => d.due_date === day);
                    const hidden = view === "month" ? bars.filter((b) => b.lane >= MAX_LANES && onDay(b.item, day)).length : 0;
                    const outside = view === "month" && !day.startsWith(month);
                    return (
                      <div key={day} className={`border-r border-slate-100 px-1.5 pb-1 pt-1.5 last:border-r-0 ${outside ? "bg-slate-50/70" : ""} ${view === "week" ? "min-h-64" : "min-h-28"}`}>
                        <div className="flex items-center justify-between gap-1">
                          <Link href={href("week", day)} className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs font-semibold ${day === today ? "bg-brand-600 text-white" : outside ? "text-slate-400" : "text-slate-700 hover:bg-slate-100"}`}>
                            {view === "week" ? fmt(day, { day: "numeric", month: "short" }) : Number(day.slice(8))}
                          </Link>
                        </div>
                        <div style={{ height: `${lanes * 1.75}rem` }} aria-hidden />
                        {view === "month" && dayDue.length > 0 && (
                          <Link href={href("week", day)} className="mb-1 flex items-center gap-1 truncate rounded-md bg-red-600 px-1.5 py-1 text-[11px] font-semibold text-white shadow-sm hover:bg-red-700" title={dayDue.map((d) => d.title).join("\n")}>
                            <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden />
                            <span className="truncate">{dayDue.length === 1 ? dayDue[0].title : `${dayDue.length} things due`}</span>
                          </Link>
                        )}
                        {hidden > 0 && <Link href={href("week", day)} className="block text-[11px] font-medium text-slate-500 hover:text-slate-900">+{hidden} more</Link>}
                        {view === "week" && (
                          <ul className="mt-1 space-y-1">
                            {dayDue.map((d) => (
                              <li key={d.source_key}>
                                <Link href={d.href} className="block rounded-md bg-red-600 px-1.5 py-1 text-[11px] font-semibold leading-tight text-white shadow-sm hover:bg-red-700">
                                  {d.title}<span className="block font-normal text-red-100">{d.category}</span>
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
                {/* job bars laid over the cells, spanning their days */}
                <div className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1 px-0.5" style={{ gridAutoRows: "1.5rem" }}>
                  {shown.map((b) => {
                    const team = b.item.team;
                    return (
                      <Link
                        key={`${b.item.id}-${monday}`}
                        href={b.item.href}
                        style={{ gridColumn: `${b.from + 1} / ${b.to + 2}`, gridRow: b.lane + 1 }}
                        className={`pointer-events-auto mx-0.5 flex items-center truncate px-2 text-xs font-semibold shadow-sm hover:brightness-95 ${BAR[b.item.status] ?? BAR.planned} ${b.continued ? "rounded-l-none" : "rounded-l-md"} ${b.continues ? "rounded-r-none" : "rounded-r-md"}`}
                        title={[b.item.name, team.length ? `Team: ${team.join(", ")}` : ""].filter(Boolean).join("\n")}
                      >
                        {b.continued && "‹ "}{b.item.name}{view === "week" && team.length > 0 && <span className="ml-1.5 font-normal opacity-80">· {team.join(", ")}</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      <p className="text-xs text-slate-500">Jobs run from their start date to their expected completion. Click a day to see that week in detail, or a job to open it.</p>
    </div>
  );
}

function TeamGrid({ days, people, jobs, leave, today }: { days: string[]; people: Person[]; jobs: Job[]; leave: Leave[]; today: string }) {
  const byId = new Map(jobs.map((j) => [j.id, j]));
  if (people.length === 0) return <p className="rounded-2xl border border-slate-200 bg-card p-6 text-sm text-slate-600">Add employees and put them on jobs to see who&apos;s where.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-card">
      <table className="w-full min-w-[720px] table-fixed text-left text-xs">
        <thead className="bg-slate-50 text-slate-500">
          <tr>
            <th className="w-36 px-3 py-2 font-semibold">Person</th>
            {days.map((d, i) => (
              <th key={d} className={`px-2 py-2 font-semibold ${d === today ? "text-brand-600" : ""}`}>{DAYS[i]} {Number(d.slice(8))}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {people.map((p) => {
            const theirs = p.job_assignments.flatMap((a) => (byId.has(a.job_id) ? [byId.get(a.job_id)!] : []));
            return (
              <tr key={p.id}>
                <th scope="row" className="truncate px-3 py-2 text-sm font-medium text-slate-900">{p.full_name}</th>
                {days.map((d) => {
                  const on = theirs.filter((j) => onDay(j, d));
                  const off = leave.find((l) => l.employee_id === p.id && l.start_date <= d && l.end_date >= d);
                  return (
                    <td key={d} className={`px-1 py-1.5 align-top ${d === today ? "bg-mint/50" : ""}`}>
                      {off && <Link href="/leave" className={`mb-1 block truncate rounded-md px-1.5 py-1 font-semibold ${BAR.leave}`}>{LEAVE_KINDS[off.kind] ?? "Leave"}</Link>}
                      {on.length === 0 ? !off && <span className="block px-1 text-slate-300">Free</span> : on.map((j) => (
                        <Link key={j.id} href={`/jobs/${j.id}`} className={`mb-1 block truncate rounded-md px-1.5 py-1 font-semibold ${BAR[j.status] ?? BAR.planned}`}>{j.name}</Link>
                      ))}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
