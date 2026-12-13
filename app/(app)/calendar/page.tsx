import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isoDay, onDay, shift, weekStart } from "@/lib/calendar";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

type Job = {
  id: string; name: string; status: string; start_date: string | null; due_date: string | null; site_address: string | null;
  job_assignments: { employee: { full_name: string } | null }[];
  job_vehicles: { off_job_on: string | null; vehicle: { registration: string } | null; hire: { machine: string } | null }[];
};
type Due = { source_key: string; category: string; title: string; href: string; due_date: string };

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const nice = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ week?: string }> }) {
  const me = await getCurrentMember();
  if (!me?.member || me.member.role === "employee") notFound();
  const start = weekStart((await searchParams).week);
  const end = shift(start, 6);
  const today = isoDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => shift(start, i));

  const supabase = await createClient();
  const [jobsQ, dueQ, unschedQ] = await Promise.all([
    supabase.from("jobs")
      .select("id, name, status, start_date, due_date, site_address, job_assignments(employee:employees(full_name)), job_vehicles(off_job_on, vehicle:vehicles(registration), hire:hires(machine))")
      .eq("archived", false).in("status", ["planned", "in_progress", "on_hold"])
      .lte("start_date", end).or(`due_date.gte.${start},due_date.is.null`).order("start_date").limit(300),
    supabase.from("due_items").select("source_key, category, title, href, due_date").gte("due_date", start).lte("due_date", end).order("due_date").limit(300),
    supabase.from("jobs").select("id", { count: "exact", head: true }).eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).is("start_date", null),
  ]);
  const jobs = (jobsQ.data ?? []) as unknown as Job[];
  const due = (dueQ.data ?? []) as Due[];
  const unscheduled = unschedQ.count ?? 0;
  const nav = "inline-flex items-center gap-1 rounded-full border border-slate-300 bg-card px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Calendar</h1>
          <p className="text-sm text-slate-500">Week of {nice(start)} to {nice(end)}: jobs on site, who and what is on them, and what&apos;s due.</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/calendar?week=${shift(start, -7)}`} className={nav} aria-label="Previous week"><ChevronLeft className="h-4 w-4" aria-hidden />Prev</Link>
          <Link href="/calendar" className={nav}>This week</Link>
          <Link href={`/calendar?week=${shift(start, 7)}`} className={nav} aria-label="Next week">Next<ChevronRight className="h-4 w-4" aria-hidden /></Link>
        </div>
      </div>

      {unscheduled > 0 && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {unscheduled} open job{unscheduled === 1 ? " has" : "s have"} no start date, so {unscheduled === 1 ? "it isn't" : "they aren't"} on the calendar. Add a start date on the <Link href="/jobs" className="font-semibold underline">job</Link> to plan it.
        </p>
      )}

      <div className="grid gap-3 md:grid-cols-7">
        {days.map((day, i) => {
          const dayJobs = jobs.filter((j) => onDay(j, day));
          const dayDue = due.filter((d) => d.due_date === day);
          const isToday = day === today;
          return (
            <section key={day} aria-label={`${DAY_NAMES[i]} ${nice(day)}`} className={`min-h-28 rounded-2xl border bg-card p-3 ${isToday ? "border-brand-600 ring-1 ring-brand-600" : "border-slate-200"}`}>
              <h2 className={`mb-2 text-sm font-semibold ${isToday ? "text-brand-600" : "text-slate-900"}`}>{DAY_NAMES[i]} {nice(day)}{isToday && " · Today"}</h2>
              <ul className="space-y-2">
                {dayJobs.map((j) => {
                  const team = j.job_assignments.flatMap((a) => (a.employee ? [a.employee.full_name] : []));
                  const kit = j.job_vehicles.filter((v) => !v.off_job_on).flatMap((v) => (v.vehicle ? [v.vehicle.registration] : v.hire ? [v.hire.machine] : []));
                  return (
                    <li key={j.id}>
                      <Link href={`/jobs/${j.id}`} className="block rounded-lg bg-mint px-2.5 py-2 text-xs hover:ring-1 hover:ring-brand-500">
                        <span className="block text-sm font-semibold text-slate-900">{j.name}</span>
                        {j.status === "on_hold" && <span className="block font-medium text-amber-700">On hold</span>}
                        {team.length > 0 && <span className="block text-slate-700">{team.join(", ")}</span>}
                        {kit.length > 0 && <span className="block text-slate-500">{kit.join(", ")}</span>}
                      </Link>
                    </li>
                  );
                })}
                {dayDue.map((d) => (
                  <li key={d.source_key}>
                    <Link href={d.href} className="block rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900 hover:border-amber-400">
                      <span className="font-medium">{d.title}</span> <span className="text-amber-700">· {d.category}</span>
                    </Link>
                  </li>
                ))}
                {dayJobs.length === 0 && dayDue.length === 0 && <li className="text-xs text-slate-400">Nothing booked</li>}
              </ul>
            </section>
          );
        })}
      </div>
      <p className="text-xs text-slate-500">Jobs show from their start date to their expected completion date. Green = job on site, amber = something due that day.</p>
    </div>
  );
}
