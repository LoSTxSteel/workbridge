import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Rota</h1>
          <p className="text-sm text-slate-500">{range}. {staff ? "Where everyone is working this week." : "Where you're working this week."}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/rota?w=${shift(week, -7)}`} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">← Last week</Link>
          <Link href="/rota" className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">This week</Link>
          <Link href={`/rota?w=${shift(week, 7)}`} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">Next week →</Link>
        </div>
      </div>
      {sp.msg && <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{sp.msg.slice(0, 200)}</p>}

      <Card title={staff ? "Everyone" : "Your week"} subtitle={staff ? "Tap any day to change where someone is." : undefined}>
        {people === 0 ? <p className="text-sm text-slate-500">{rotaQ.error ? "Couldn't load the rota. Refresh to try again." : staff ? "No staff yet. Add them under Employees." : "You're not linked to a staff record yet. Ask your manager."}</p>
          : <RotaBoard rows={rows} days={days} today={today} jobs={jobs} staff={staff} />}
      </Card>

      {staff && (
        <Card title="Rota settings">
          <div className="flex flex-wrap items-start gap-6">
            <form action={copyLastWeek}>
              <input type="hidden" name="week" value={week} />
              <button className="rounded-full border border-brand-600 px-4 py-2 text-sm font-semibold text-brand-700 hover:bg-brand-50">Copy last week onto this week</button>
              <p className="mt-1 text-xs text-slate-500">Days you&apos;ve already set this week are kept.</p>
            </form>
            <form action={setTeamVisible} className="text-sm">
              <input type="hidden" name="week" value={week} />
              <label className="flex items-center gap-2 text-slate-700">
                <input type="checkbox" name="team_visible" defaultChecked={!!(setQ.data as { team_visible?: boolean } | null)?.team_visible} className="h-4 w-4" />
                Workers can see where everyone is
              </label>
              <p className="mt-1 text-xs text-slate-500">Off: each worker only sees their own days.</p>
              <button className="mt-2 rounded-full bg-brand-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-brand-500">Save setting</button>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}
