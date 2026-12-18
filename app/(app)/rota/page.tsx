import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight, Copy } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { isoDay, shift, weekStart } from "@/lib/calendar";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { copyLastWeek, setTeamVisible } from "./actions";
import { RotaBoard, type RotaRow } from "./RotaBoard";

export const metadata = { title: "Rota — Worksbridge" };

/** Where everyone is this week. Managers set it; empty days fill in from leave and job assignments. */
export default async function RotaPage({ searchParams }: { searchParams: Promise<{ w?: string; msg?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!role) notFound();
  const staff = role !== "employee";
  const sp = await searchParams;
  const week = weekStart(sp.w);
  const days = Array.from({ length: 7 }, (_, i) => shift(week, i));
  const today = isoDay(new Date());
  const supabase = await createClient();
  const [rotaQ, jobsQ, setQ] = await Promise.all([
    supabase.rpc("rota_week", { week_start: week }),
    staff ? supabase.from("jobs").select("id, name").eq("archived", false).in("status", ["planned", "in_progress"]).order("name") : Promise.resolve({ data: [] }),
    staff ? supabase.from("rota_settings").select("team_visible").maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const rows = (rotaQ.data ?? []) as RotaRow[];
  const jobs = (jobsQ.data ?? []) as { id: string; name: string }[];
  const people = new Set(rows.map((r) => r.employee_id)).size;
  const range = `${new Date(`${week}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${new Date(`${days[6]}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;

  const teamVisible = !!(setQ.data as { team_visible?: boolean } | null)?.team_visible;
  const arrow = "grid h-9 w-9 place-items-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-slate-900";

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Rota</h1>
          <p className="text-sm text-slate-500">{staff ? "Who's working where. Click a day to change it." : "Where you're working."}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <nav aria-label="Week" className="flex items-center rounded-full border border-slate-200 bg-card p-0.5 shadow-sm">
            <Link href={`/rota?w=${shift(week, -7)}`} aria-label="Previous week" className={arrow}><ChevronLeft aria-hidden className="h-4 w-4" /></Link>
            <span className="min-w-40 px-2 text-center text-sm font-medium text-slate-900">{range}</span>
            <Link href={`/rota?w=${shift(week, 7)}`} aria-label="Next week" className={arrow}><ChevronRight aria-hidden className="h-4 w-4" /></Link>
          </nav>
          {!days.includes(today) && <Link href="/rota" className="rounded-full border border-slate-200 bg-card px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">This week</Link>}
          {staff && (
            <form action={copyLastWeek}>
              <input type="hidden" name="week" value={week} />
              <SubmitButton title="Copies last week's days onto this week. Days you've already set are kept." className="rounded-full border border-slate-200 bg-card px-4 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50">
                <Copy aria-hidden className="h-4 w-4" /> Copy last week
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
      {sp.msg && <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{sp.msg.slice(0, 200)}</p>}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-card shadow-sm" aria-label={`Rota for ${range}`}>
        {people === 0
          ? <p className="p-6 text-sm text-slate-500">{rotaQ.error ? "Couldn't load the rota. Refresh to try again." : staff ? "No staff yet. Add them under Employees." : "You're not linked to a staff record yet. Ask your manager."}</p>
          : <RotaBoard rows={rows} days={days} today={today} jobs={jobs} staff={staff} />}
      </section>

      {staff && (
        <form action={setTeamVisible} className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <input type="hidden" name="week" value={week} />
          <label className="flex items-center gap-2">
            <input type="checkbox" name="team_visible" defaultChecked={teamVisible} className="h-4 w-4" />
            Workers can see the whole team&apos;s rota <span className="text-slate-400">(off: they only see their own days)</span>
          </label>
          <SubmitButton className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50">Save</SubmitButton>
        </form>
      )}
    </div>
  );
}
