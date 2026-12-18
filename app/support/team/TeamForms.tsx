"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { addPerson, deleteLevel, removePerson, saveLevel, setPersonLevel, type TeamState } from "./actions";

export type Level = { id: string; name: string; rank: number; is_owner: boolean; can_fix_logins: boolean; can_import: boolean; can_suspend: boolean; can_billing: boolean; can_manage_team: boolean; people: number };

export const PERMS: [keyof Level & `can_${string}`, string, string][] = [
  ["can_fix_logins", "logins", "Fix logins (password reset, 2-step reset, change email)"],
  ["can_import", "import", "Import data for a firm (when the firm allows it)"],
  ["can_suspend", "suspend", "Suspend and reactivate firms"],
  ["can_billing", "billing", "Approve firms, free days, free accounts, edit business details"],
  ["can_manage_team", "team", "Manage the support team (levels and people ranked below them)"],
];
const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm text-slate-900";
const Result = ({ s }: { s: TeamState }) => s?.error ? <p role="alert" className="text-sm text-red-600">{s.error}</p> : s?.ok ? <p role="status" className="text-sm text-emerald-700">{s.ok}</p> : null;

/** Create a level (no `level`) or edit one. Only ticks you have yourself can be given. */
export function LevelForm({ level, myRank, mine }: { level?: Level; myRank: number; mine: Record<string, boolean> }) {
  const [state, action] = useActionState<TeamState, FormData>(saveLevel.bind(null, level?.id ?? null), undefined);
  const [del, remove] = useActionState<TeamState, FormData>(deleteLevel.bind(null, level?.id ?? ""), undefined);
  return (
    <div className="space-y-3">
      <form action={action} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_8rem]">
          <label className="text-sm font-medium text-slate-700">Level name<input name="name" required maxLength={40} defaultValue={level?.name ?? ""} placeholder="e.g. Senior support" className={field} /></label>
          <label className="text-sm font-medium text-slate-700">Rank<input name="rank" type="number" required min={myRank + 1} max={999} defaultValue={level?.rank ?? myRank + 10} className={field} /></label>
        </div>
        <fieldset className="space-y-1.5">
          <legend className="mb-1 text-sm font-medium text-slate-700">Can do</legend>
          {PERMS.map(([col, key, label]) => (
            <label key={col} className={`flex items-start gap-2 text-sm ${mine[key] ? "text-slate-700" : "text-slate-400"}`}>
              <input type="checkbox" name={key} defaultChecked={!!level?.[col]} disabled={!mine[key]} className="mt-0.5 h-4 w-4" />
              {label}{!mine[key] && " (you can't give this)"}
            </label>
          ))}
        </fieldset>
        <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">{level ? "Save level" : "Create level"}</SubmitButton>
        <Result s={state} />
      </form>
      {level && level.people === 0 && (
        <form action={remove}>
          <SubmitButton className="text-sm font-medium text-red-600 hover:underline">Remove this level</SubmitButton>
          <Result s={del} />
        </form>
      )}
    </div>
  );
}

export function AddPersonForm({ levels }: { levels: Level[] }) {
  const [state, action] = useActionState<TeamState, FormData>(addPerson, undefined);
  return (
    <form action={action} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="text-sm font-medium text-slate-700">Name<input name="name" required maxLength={80} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Email<input name="email" type="email" required maxLength={200} className={field} /></label>
      <label className="text-sm font-medium text-slate-700">Level
        <select name="level" required defaultValue="" className={field}>
          <option value="" disabled>Pick…</option>
          {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Send invite</SubmitButton>
        <span className="text-xs text-slate-500">They choose a password, then must turn on 2-step verification before they can see anything.</span>
      </div>
      <div className="sm:col-span-3"><Result s={state} /></div>
    </form>
  );
}

export function PersonControls({ userId, levelId, levels }: { userId: string; levelId: string; levels: Level[] }) {
  const [moved, move] = useActionState<TeamState, FormData>(setPersonLevel.bind(null, userId), undefined);
  const [gone, remove] = useActionState<TeamState, FormData>(removePerson.bind(null, userId), undefined);
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-2">
        <form action={move} className="flex items-center gap-2">
          <select name="level" defaultValue={levelId} aria-label="Level" className="rounded-lg border border-slate-300 bg-card px-2 py-1.5 text-sm">
            {levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
          <SubmitButton className="rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Change</SubmitButton>
        </form>
        <form action={remove}><SubmitButton className="rounded-full px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Remove from team</SubmitButton></form>
      </div>
      <Result s={moved} /><Result s={gone} />
    </div>
  );
}
