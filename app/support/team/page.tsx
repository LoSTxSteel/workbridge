import { notFound } from "next/navigation";
import { Badge, Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { PageTitle, SupportShell, supportAccess } from "../SupportHeader";
import { AddPersonForm, LevelForm, PERMS, PersonControls, type Level } from "./TeamForms";

export const metadata = { title: "Support team · Worksbridge", robots: { index: false } };

type Person = { user_id: string; full_name: string | null; email: string; level_id: string; rank: number; added: string; last_sign_in_at: string | null; two_factor: boolean };
type Team = { levels: Level[]; people: Person[]; log: { at: string; action: string; detail: string | null; by: string | null }[] };
const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never");

/** The support team: levels (ranked, with tick-box permissions) and the people in them. You manage only what ranks below you. */
export default async function SupportTeamPage() {
  const access = await supportAccess("/support/team");
  if (!access.team) notFound();
  const { data, error } = await (await createClient()).rpc("support_team");
  if (error || !data) notFound();
  const t = data as Team;
  const below = t.levels.filter((l) => l.rank > access.rank); // the levels you can edit and hand out
  const levelName = (id: string) => t.levels.find((l) => l.id === id)?.name ?? "—";
  const mine = { logins: access.logins, import: access.import, suspend: access.suspend, billing: access.billing, team: access.team };

  return (
    <SupportShell access={access} section="team">
      <PageTitle title="Support team" sub="Who can use this console, and what each level may do." />

      <Card title="People" subtitle="Everyone in the support team. You can change or remove people ranked below you.">
        <ul className="divide-y divide-slate-100">
          {t.people.map((p) => (
            <li key={p.user_id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-slate-900">{p.full_name || p.email}</span>
                  <Badge tone="grey">{levelName(p.level_id)}</Badge>
                  {p.two_factor ? <Badge tone="green">2-step on</Badge> : <Badge tone="amber">Hasn&apos;t set up 2-step yet</Badge>}
                </div>
                <p className="text-sm text-slate-500">{p.email} · last logged in {when(p.last_sign_in_at)}</p>
              </div>
              {p.rank > access.rank && below.length > 0 && <PersonControls userId={p.user_id} levelId={p.level_id} levels={below} />}
            </li>
          ))}
        </ul>
      </Card>

      {below.length > 0 && (
        <Card title="Add someone to support" subtitle="They get an email to choose a password. Nothing opens until they turn on 2-step verification.">
          <AddPersonForm levels={below} />
        </Card>
      )}

      <Card title="Levels" subtitle="Rank 0 is the top. Lower numbers outrank higher ones, and people can only manage levels and people ranked below them.">
        <ol className="space-y-3">
          {t.levels.map((l) => (
            <li key={l.id} className="rounded-lg border border-slate-200 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="grid h-7 min-w-7 place-items-center rounded-md bg-slate-100 px-2 text-xs font-semibold text-slate-700">{l.rank}</span>
                <span className="font-semibold text-slate-900">{l.name}</span>
                <span className="text-sm text-slate-500">{l.people} {l.people === 1 ? "person" : "people"}</span>
              </div>
              <p className="mt-2 text-sm text-slate-600">
                {l.is_owner ? "Everything. This level can't be changed or removed." : PERMS.filter(([col]) => l[col]).map(([, , label]) => label.split(" (")[0]).join(" · ") || "View firms only"}
              </p>
              {!l.is_owner && l.rank > access.rank && (
                <details className="mt-3">
                  <summary className="cursor-pointer text-sm font-medium text-brand-600 hover:underline">Edit level</summary>
                  <div className="mt-3"><LevelForm level={l} myRank={access.rank} mine={mine} /></div>
                </details>
              )}
            </li>
          ))}
        </ol>
        <details className="mt-4 rounded-lg border border-dashed border-slate-300 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-brand-600">Create a new level</summary>
          <div className="mt-3"><LevelForm myRank={access.rank} mine={mine} /></div>
        </details>
      </Card>

      <Card title="Team log" subtitle="Every change to levels and people.">
        {t.log.length === 0 ? <p className="text-sm text-slate-500">Nothing yet.</p> : (
          <ul className="space-y-1.5 text-sm">
            {t.log.map((l, i) => (
              <li key={i} className="flex flex-wrap gap-x-3"><span className="w-40 shrink-0 text-slate-500">{when(l.at)}</span><span className="font-medium text-slate-900">{l.action}</span>{l.detail && <span className="text-slate-600">{l.detail}</span>}{l.by && <span className="text-xs text-slate-400">by {l.by}</span>}</li>
            ))}
          </ul>
        )}
      </Card>
    </SupportShell>
  );
}
