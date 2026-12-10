import { Card, Badge, Stat, type Tone } from "@/components/ui";
import { hoursWorked, labourCost } from "@/lib/costs";
import { formatMoney } from "@/lib/dates";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { addEntry, clockIn, clockOut, correctEntry, reviewEntry } from "./actions";
import { ClockInForm, ClockOutForm, EntryForm } from "./forms";
import { SubmitButton } from "@/components/SubmitButton";

// shortcut: times are shown in UK time for every business; store a time zone per business if Workbridge goes abroad.
const fmt = (iso: string, opts: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", ...opts });
const day = (iso: string) => fmt(iso, { weekday: "short", day: "numeric", month: "short" });
const time = (iso: string) => fmt(iso, { hour: "2-digit", minute: "2-digit" });
const hrs = (n: number) => `${n.toFixed(2)} h`;
const STATUS: Record<string, Tone> = { open: "blue", submitted: "amber", approved: "green", rejected: "red" };

type Entry = {
  id: string; clock_in: string; clock_out: string | null; break_minutes: number; status: string; notes: string | null;
  employee: { full_name: string; pay_type: string; pay_rate: string | null } | null; job: { name: string } | null;
};

export default async function TimesheetsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const me = await getCurrentMember();
  const business = me?.member?.business;
  if (!me || !business) return null;
  const role = me.member!.role;
  const staff = role !== "employee";
  const requested = (await searchParams).show ?? "submitted";
  const show = ["submitted", "open", "approved", "rejected"].includes(requested) ? requested : "submitted";
  const supabase = await createClient();

  const select = "id, clock_in, clock_out, break_minutes, status, notes, employee:employees(full_name, pay_type, pay_rate), job:jobs(name)";
  // All requests go out together. "My" entries are matched through the employee record linked to this login.
  const [myEmployee, mine, assigned, team, people, allJobs] = await Promise.all([
    supabase.from("employees").select("id").eq("user_id", me.userId).eq("business_id", business.id).maybeSingle(),
    supabase.from("time_entries").select(staff ? `${select}, me:employees!inner(user_id)` : "id, clock_in, clock_out, break_minutes, status, notes, me:employees!inner(user_id)").eq("me.user_id", me.userId).order("clock_in", { ascending: false }).limit(20),
    supabase.from("my_assigned_jobs").select("id, name").order("name"),
    staff ? supabase.from("time_entries").select(select).eq("status", show).order("clock_in", { ascending: false }).limit(200) : Promise.resolve({ data: [] }),
    staff ? supabase.from("employees").select("id, full_name").eq("archived", false).neq("employment_status", "left").order("full_name") : Promise.resolve({ data: [] }),
    staff ? supabase.from("jobs").select("id, name").eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).order("name") : Promise.resolve({ data: [] }),
  ]);
  const myId = (myEmployee.data?.id as string | undefined) ?? null;
  const myEntries = (myId ? mine.data ?? [] : []) as unknown as Entry[];
  const open = myEntries.find((e) => !e.clock_out);
  const jobsForMe = staff ? (allJobs.data ?? []) as { id: string; name: string }[] : (assigned.data ?? []) as { id: string; name: string }[];
  const jobOpts = jobsForMe.map((j) => ({ id: j.id, label: j.name }));
  const teamEntries = (team.data ?? []) as unknown as Entry[];
  const weekStart = new Date(); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7)); weekStart.setHours(0, 0, 0, 0);
  const myWeek = myEntries.filter((e) => new Date(e.clock_in) >= weekStart).reduce((s, e) => s + hoursWorked(e), 0);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Timesheets</h1>

      {myId ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card title={open ? "You're clocked in" : "Clock in"} subtitle={open ? `Since ${time(open.clock_in)} on ${day(open.clock_in)}` : "Start your working day"} className="lg:col-span-2">
            {open ? <ClockOutForm action={clockOut.bind(null, open.id)} /> : <ClockInForm action={clockIn} jobs={jobOpts} />}
          </Card>
          <Card title="This week">
            <Stat label="Hours worked (finished entries)" value={hrs(myWeek)} />
          </Card>
          {!staff && (
            <Card title="My jobs" className="lg:col-span-3">
              <ul className="divide-y divide-slate-100 text-sm">
                {((assigned.data ?? []) as { id: string; name: string }[]).map((j) => <li key={j.id} className="py-2 font-medium text-slate-900">{j.name}</li>)}
                {!assigned.data?.length && <li className="py-2 text-slate-500">You haven&apos;t been assigned to any jobs yet.</li>}
              </ul>
            </Card>
          )}
          <Card title="My recent timesheets" className="lg:col-span-3">
            <EntryTable entries={myEntries} showEmployee={false} />
          </Card>
        </div>
      ) : (
        !staff && <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">Your login isn&apos;t linked to an employee record yet. Please ask your manager.</p>
      )}

      {staff && (
        <>
          <Card title="Team timesheets" subtitle="Approve, reject or correct. Every correction is kept in the audit log.">
            <nav className="mb-4 flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium" aria-label="Filter timesheets">
              {[["submitted", "Waiting for approval"], ["open", "Clocked in now"], ["approved", "Approved"], ["rejected", "Rejected"]].map(([v, l]) => (
                <a key={v} href={`/timesheets?show=${v}`} aria-current={show === v ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${show === v ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{l}</a>
              ))}
            </nav>
            <EntryTable entries={teamEntries} showEmployee staffActions={show !== "open"} />
          </Card>
          <Card title="Add a timesheet entry" subtitle="For staff without a login, or a missed clock-in. Added entries count as approved.">
            <EntryForm action={addEntry} employees={((people.data ?? []) as { id: string; full_name: string }[]).map((p) => ({ id: p.id, label: p.full_name }))} jobs={jobOpts} submitLabel="Add entry" />
          </Card>
        </>
      )}
    </div>
  );
}

function EntryTable({ entries, showEmployee, staffActions }: { entries: Entry[]; showEmployee: boolean; staffActions?: boolean }) {
  if (!entries.length) return <p className="text-sm text-slate-500">Nothing here.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {entries.map((e) => {
        const h = hoursWorked(e);
        return (
          <li key={e.id} className="py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0 text-sm">
                <p className="font-medium text-slate-900">
                  {showEmployee && `${e.employee?.full_name ?? "—"} · `}{day(e.clock_in)}, {time(e.clock_in)}–{e.clock_out ? time(e.clock_out) : "now"}
                </p>
                <p className="text-xs text-slate-500">
                  {e.job?.name ?? "No job"} · {e.break_minutes} min break · {hrs(h)}
                  {showEmployee && e.employee && ` · ${formatMoney(labourCost(e, e.employee))}`}
                  {e.notes && ` · “${e.notes}”`}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={STATUS[e.status]}>{e.status === "submitted" ? "Waiting" : e.status}</Badge>
                {staffActions && e.status !== "approved" && e.status !== "open" && (
                  <form action={reviewEntry.bind(null, e.id, "approved")}><SubmitButton className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500">Approve</SubmitButton></form>
                )}
                {staffActions && e.status === "submitted" && (
                  <form action={reviewEntry.bind(null, e.id, "rejected")}><SubmitButton className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">Reject</SubmitButton></form>
                )}
              </div>
            </div>
            {staffActions && e.clock_out && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-medium text-brand-600">Correct times</summary>
                <div className="mt-3"><EntryForm action={correctEntry.bind(null, e.id)} initial={e} submitLabel="Save correction" /></div>
              </details>
            )}
          </li>
        );
      })}
    </ul>
  );
}
