import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { isoDay, shift, weekStart } from "@/lib/calendar";
import { PLACES } from "@/lib/rota";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { copyLastWeek, setRotaCell, setTeamVisible } from "./actions";

export const metadata = { title: "Rota — Worksbridge" };

type Row = { employee_id: string; full_name: string; day: string; kind: "job" | "place" | "leave" | "auto" | "none"; job_id: string | null; label: string | null; note: string | null };

const TONE: Record<Row["kind"], string> = {
  job: "bg-brand-50 text-brand-700",
  auto: "border border-dashed border-brand-300 text-brand-700",
  place: "bg-slate-100 text-slate-700",
  leave: "bg-amber-50 text-amber-800",
  none: "text-slate-400",
};
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-2 py-1.5 text-base text-slate-900 sm:text-sm";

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
  const rows = (rotaQ.data ?? []) as Row[];
  const jobs = (jobsQ.data ?? []) as { id: string; name: string }[];
  const people = [...new Map(rows.map((r) => [r.employee_id, r.full_name])).entries()];
  const cell = (id: string, day: string) => rows.find((r) => r.employee_id === id && r.day === day);
  const dayName = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  const range = `${new Date(`${week}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })} – ${new Date(`${days[6]}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Rota</h1>
          <p className="text-sm text-slate-500">{range}. {staff ? "Tap a day to say where someone is." : "Where you're working this week."}</p>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <Link href={`/rota?w=${shift(week, -7)}`} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">← Last week</Link>
          <Link href="/rota" className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">This week</Link>
          <Link href={`/rota?w=${shift(week, 7)}`} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">Next week →</Link>
        </div>
      </div>
      {sp.msg && <p role="status" className="rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">{sp.msg.slice(0, 200)}</p>}

      <Card title={staff ? "Everyone" : "Your week"} subtitle="Dashed days come from the jobs people are assigned to. Set a day to change it.">
        {people.length === 0 ? <p className="text-sm text-slate-500">{rotaQ.error ? "Couldn't load the rota. Refresh to try again." : staff ? "No staff yet. Add them under Employees." : "You're not linked to a staff record yet. Ask your manager."}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] table-fixed text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="sticky left-0 w-32 bg-card py-2 pr-2 font-medium">Name</th>
                  {days.map((d) => <th key={d} className={`px-1 py-2 font-medium ${d === today ? "text-brand-700" : ""}`}>{dayName(d)}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 align-top">
                {people.map(([id, name]) => (
                  <tr key={id}>
                    <td className="sticky left-0 bg-card py-2 pr-2 font-medium text-slate-900">{name}</td>
                    {days.map((d) => {
                      const c = cell(id, d);
                      const kind = c?.kind ?? "none";
                      const chip = (
                        <span className={`block rounded-md px-1.5 py-1 text-xs ${TONE[kind]}`} title={c?.note ?? undefined}>
                          {c?.label ?? "—"}{c?.note ? " •" : ""}
                        </span>
                      );
                      return (
                        <td key={d} className="px-1 py-2">
                          {!staff ? chip : (
                            <details className="group">
                              <summary className="cursor-pointer list-none" aria-label={`${name}, ${dayName(d)}: ${c?.label ?? "nothing set"}. Change`}>{chip}</summary>
                              <form action={setRotaCell} className="mt-1 space-y-1 rounded-lg border border-slate-200 bg-card p-2 shadow-sm">
                                <input type="hidden" name="employee_id" value={id} />
                                <input type="hidden" name="day" value={d} />
                                <label className="block text-xs text-slate-600">Where
                                  <select name="choice" defaultValue={c?.kind === "job" || c?.kind === "auto" ? `job:${c.job_id}` : c?.kind === "place" ? (PLACES.includes(c.label ?? "") ? c.label! : "other") : ""} required className={field}>
                                    <option value="" disabled>Pick…</option>
                                    {jobs.length > 0 && <optgroup label="Jobs">{jobs.map((j) => <option key={j.id} value={`job:${j.id}`}>{j.name}</option>)}</optgroup>}
                                    <optgroup label="Other">{PLACES.map((p) => <option key={p} value={p}>{p}</option>)}<option value="other">Somewhere else…</option></optgroup>
                                    {(c?.kind === "job" || c?.kind === "place") && <option value="clear">Clear this day</option>}
                                  </select>
                                </label>
                                <label className="block text-xs text-slate-600">Somewhere else<input name="place" maxLength={60} defaultValue={c?.kind === "place" && !PLACES.includes(c.label ?? "") ? c.label ?? "" : ""} placeholder="Only if picked above" className={field} /></label>
                                <label className="block text-xs text-slate-600">Note<input name="note" maxLength={200} defaultValue={c?.note ?? ""} placeholder="e.g. Bring the dumper" className={field} /></label>
                                <button className="w-full rounded-full bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-500">Save</button>
                              </form>
                            </details>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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
