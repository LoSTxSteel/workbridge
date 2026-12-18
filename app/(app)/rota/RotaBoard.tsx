"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { MapPin, Palmtree, Plus, StickyNote } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { jobTone, PLACES } from "@/lib/rota";
import { setRotaCell, type CellState } from "./actions";

export type RotaRow = { employee_id: string; full_name: string; day: string; kind: "job" | "place" | "leave" | "auto" | "none"; job_id: string | null; label: string | null; note: string | null };
type Edit = { id: string; name: string; day: string; cell?: RotaRow };

const dayLong = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
const dayShort = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
const dayNum = (d: string) => new Date(`${d}T00:00:00`).getDate();
const weekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00`).getDay());
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

function tone(c?: RotaRow) {
  switch (c?.kind) {
    case "job": return `border border-slate-200 border-l-4 bg-card text-slate-800 shadow-sm ${jobTone(c.job_id ?? "").bar}`;
    case "auto": return `border border-dashed border-slate-300 border-l-4 text-slate-600 ${jobTone(c.job_id ?? "").bar}`;
    case "place": return "border border-slate-200 border-l-4 border-l-slate-400 bg-slate-50 text-slate-700";
    case "leave": return "border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 text-amber-900";
    default: return "border border-transparent text-slate-300";
  }
}

function Chip({ c, staff }: { c?: RotaRow; staff: boolean }) {
  const empty = !c || c.kind === "none";
  if (empty) return (
    <span className="flex min-h-12 w-full items-center justify-center rounded-md text-xs text-slate-300 group-hover:bg-slate-50 group-hover:text-slate-500">
      {staff ? <><Plus aria-hidden className="h-4 w-4" /><span className="sr-only">Add</span></> : "—"}
    </span>
  );
  return (
    <span className={`flex min-h-12 w-full flex-col justify-center rounded-md px-2 py-1.5 text-left text-xs leading-snug ${tone(c)}`}>
      <span className="flex items-start gap-1 font-medium">
        {c!.kind === "place" && <MapPin aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />}
        {c!.kind === "leave" && <Palmtree aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />}
        <span className="line-clamp-2 break-words">{c!.label}</span>
      </span>
      {c!.note && <span className="mt-0.5 flex items-center gap-1 text-slate-500"><StickyNote aria-hidden className="h-3 w-3 shrink-0" /><span className="truncate">{c!.note}</span></span>}
    </span>
  );
}

/** The week as a board: a grid on bigger screens, one day at a time on phones. Managers tap a day to change it. */
export function RotaBoard({ rows, days, today, jobs, staff }: { rows: RotaRow[]; days: string[]; today: string; jobs: { id: string; name: string }[]; staff: boolean }) {
  const people = [...new Map(rows.map((r) => [r.employee_id, r.full_name])).entries()];
  const byKey = new Map(rows.map((r) => [`${r.employee_id}|${r.day}`, r]));
  const [phoneDay, setPhoneDay] = useState(days.includes(today) ? today : days[0]);
  const [edit, setEdit] = useState<Edit>();
  const [toast, setToast] = useState<string>();
  const dialog = useRef<HTMLDialogElement>(null);

  const open = (id: string, name: string, day: string) => { setEdit({ id, name, day, cell: byKey.get(`${id}|${day}`) }); dialog.current?.showModal(); };
  const done = (msg: string) => { dialog.current?.close(); setToast(msg); setTimeout(() => setToast(undefined), 2500); };

  const cell = (id: string, name: string, day: string) => {
    const c = byKey.get(`${id}|${day}`);
    return staff ? (
      <button type="button" onClick={() => open(id, name, day)} aria-label={`${name}, ${dayLong(day)}: ${c?.label ?? "nothing set"}. Change`}
        className="group block w-full rounded-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-brand-500">
        <Chip c={c} staff />
      </button>
    ) : <Chip c={c} staff={false} />;
  };

  return (
    <>
      {/* Phones, tablets and small laptops: pick a day, see everyone on it. */}
      <div className="xl:hidden">
        <div className="-mx-1 flex gap-1 overflow-x-auto pb-2 sm:max-w-xl" role="tablist" aria-label="Day">
          {days.map((d) => (
            <button key={d} type="button" role="tab" aria-selected={d === phoneDay} onClick={() => setPhoneDay(d)}
              className={`flex min-w-12 flex-1 flex-col items-center rounded-xl px-2 py-1.5 text-xs ${d === phoneDay ? "bg-brand-600 text-white" : d === today ? "bg-brand-50 text-brand-700" : "text-slate-600"}`}>
              <span>{dayShort(d)}</span><span className="text-base font-semibold">{dayNum(d)}</span>
            </button>
          ))}
        </div>
        <ul className="mt-2 space-y-2">
          {people.map(([id, name]) => (
            <li key={id} className="flex items-center gap-3">
              <span className="w-28 shrink-0 truncate text-sm font-medium text-slate-900 sm:w-48">{name}</span>
              <div className="min-w-0 flex-1">{cell(id, name, phoneDay)}</div>
            </li>
          ))}
        </ul>
      </div>

      {/* Wide screens: the whole week. */}
      <div className="hidden xl:block">
        <table className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1 text-sm">
          <thead>
            <tr>
              <th className="w-44 text-left text-xs font-medium text-slate-500">Name</th>
              {days.map((d) => (
                <th key={d} className={`pb-2 text-center text-xs font-medium ${d === today ? "text-brand-700" : weekend(d) ? "text-slate-400" : "text-slate-500"}`}>
                  <span className="block">{dayShort(d)}</span>
                  <span className={`mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-semibold ${d === today ? "bg-brand-600 text-white" : "text-slate-800"}`}>{dayNum(d)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {people.map(([id, name]) => (
              <tr key={id} className="align-top">
                <td className="py-1 pr-2">
                  <span className="flex items-center gap-2">
                    <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(name)}</span>
                    <span className="truncate font-medium text-slate-900">{name}</span>
                  </span>
                </td>
                {days.map((d) => <td key={d} className={`p-0.5 ${d === today ? "bg-brand-50/60" : weekend(d) ? "bg-slate-50/70" : ""}`}>{cell(id, name, d)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-slate-200 border-l-4 border-l-sky-500 bg-card" />Set on the rota (stripe colour = job)</span>
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-dashed border-slate-300 border-l-4 border-l-sky-500" />From their job assignment</span>
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50" />On leave</span>
      </p>

      {staff && (
        <dialog ref={dialog} onClose={() => setEdit(undefined)} aria-label="Change rota day"
          className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-card p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
          {edit && <Editor key={`${edit.id}|${edit.day}`} edit={edit} jobs={jobs} onDone={done} onCancel={() => dialog.current?.close()} />}
        </dialog>
      )}
      {toast && <p role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg md:bottom-8">✓ {toast}</p>}
    </>
  );
}

function Editor({ edit, jobs, onDone, onCancel }: { edit: Edit; jobs: { id: string; name: string }[]; onDone: (msg: string) => void; onCancel: () => void }) {
  const c = edit.cell;
  const start = c?.kind === "job" || c?.kind === "auto" ? `job:${c.job_id}` : c?.kind === "place" ? (PLACES.includes(c.label ?? "") ? c.label! : "other") : "";
  const [choice, setChoice] = useState(start);
  const [state, action] = useActionState<CellState, FormData>(setRotaCell, undefined);
  useEffect(() => { if (state?.ok) onDone(state.ok); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps -- once per save, not when the parent re-renders
  const set = c?.kind === "job" || c?.kind === "place";
  const pill = (value: string, label: string, extra = "") => (
    <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${choice === value ? "border-brand-600 bg-brand-50 font-semibold text-brand-700" : "border-slate-200 hover:border-slate-300"} ${extra}`}>
      <input type="radio" name="choice" value={value} checked={choice === value} onChange={() => setChoice(value)} className="sr-only" />
      {value.startsWith("job:") && <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${jobTone(value.slice(4)).dot}`} />}
      <span className="truncate">{label}</span>
    </label>
  );

  return (
    <div className="p-5">
      <h2 className="text-lg font-semibold">{edit.name}</h2>
      <p className="text-sm text-slate-500">{dayLong(edit.day)}{c?.kind === "auto" ? " · from their job assignment" : c?.kind === "leave" ? " · on approved leave" : ""}</p>
      <form action={action} className="mt-4 space-y-4">
        <input type="hidden" name="employee_id" value={edit.id} />
        <input type="hidden" name="day" value={edit.day} />
        {jobs.length > 0 && (
          <fieldset>
            <legend className="mb-1.5 text-xs font-medium text-slate-500">On a job</legend>
            <div className="grid max-h-48 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">{jobs.map((j) => pill(`job:${j.id}`, j.name))}</div>
          </fieldset>
        )}
        <fieldset>
          <legend className="mb-1.5 text-xs font-medium text-slate-500">Somewhere else</legend>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">{PLACES.map((p) => pill(p, p))}{pill("other", "Other place…", "col-span-2 sm:col-span-4")}</div>
          {choice === "other" && <input name="place" required maxLength={60} autoFocus defaultValue={c?.kind === "place" && !PLACES.includes(c.label ?? "") ? c.label ?? "" : ""} placeholder="e.g. CSCS course, Leeds" aria-label="Where" className="mt-2 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-base sm:text-sm" />}
        </fieldset>
        <label className="block text-xs font-medium text-slate-500">Note <span className="font-normal">(optional)</span>
          <input name="note" maxLength={200} defaultValue={c?.note ?? ""} placeholder="e.g. Bring the 3t dumper" className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm" />
        </label>
        {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <SubmitButton disabled={!choice} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-50">Save</SubmitButton>
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
          {set && <button type="submit" name="choice" value="clear" formNoValidate onClick={() => setChoice("clear")} className="ml-auto rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">Clear day</button>}
        </div>
      </form>
    </div>
  );
}
