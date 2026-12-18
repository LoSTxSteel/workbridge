"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { GripVertical, MapPin, Palmtree, Plus, StickyNote } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { groupByJob, jobTone, notPlaced, PLACES, type JobRow, type RotaEntry } from "@/lib/rota";
import { setRotaCell, type CellState } from "./actions";

export type RotaRow = RotaEntry;
type Edit = { id: string; name: string; day: string; cell?: RotaRow };
type Job = { id: string; name: string };
type View = "person" | "job";
// What a drag carries: which assignment to apply where it's dropped.
type Drag = { employee_id?: string; choice: string; place?: string };

const dayLong = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
const dayShort = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
const dayNum = (d: string) => new Date(`${d}T00:00:00`).getDate();
const weekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00`).getDay());
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");
const firstName = (n: string) => n.split(/\s+/)[0] ?? n;
const choiceOf = (c?: RotaRow): Drag | null =>
  !c ? null : (c.kind === "job" || c.kind === "auto") && c.job_id ? { choice: `job:${c.job_id}` }
    : c.kind === "place" && c.label ? (PLACES.includes(c.label) ? { choice: c.label } : { choice: "other", place: c.label }) : null;

function tone(c?: RotaRow) {
  switch (c?.kind) {
    case "job": return `border border-slate-200 border-l-4 bg-card text-slate-800 shadow-sm ${jobTone(c.job_id ?? "").bar}`;
    case "auto": return `border border-dashed border-slate-300 border-l-4 text-slate-600 ${jobTone(c.job_id ?? "").bar}`;
    case "place": return "border border-slate-200 border-l-4 border-l-slate-400 bg-slate-50 text-slate-700";
    case "leave": return "border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 text-amber-900";
    default: return "";
  }
}

function Chip({ c, staff }: { c?: RotaRow; staff: boolean }) {
  if (!c || c.kind === "none") return (
    <span className="flex min-h-12 w-full items-center justify-center rounded-md border border-transparent text-xs text-slate-300 group-hover:border-dashed group-hover:border-slate-300 group-hover:text-slate-500">
      {staff ? <><Plus aria-hidden className="h-4 w-4" /><span className="sr-only">Add</span></> : "—"}
    </span>
  );
  return (
    <span className={`flex min-h-12 w-full flex-col justify-center rounded-md px-2 py-1.5 text-left text-xs leading-snug ${tone(c)}`}>
      <span className="flex items-start gap-1 font-medium">
        {c.kind === "place" && <MapPin aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />}
        {c.kind === "leave" && <Palmtree aria-hidden className="mt-px h-3.5 w-3.5 shrink-0" />}
        <span className="line-clamp-2 break-words">{c.label}</span>
      </span>
      {c.note && <span className="mt-0.5 flex items-center gap-1 text-slate-500"><StickyNote aria-hidden className="h-3 w-3 shrink-0" /><span className="truncate">{c.note}</span></span>}
    </span>
  );
}

/** A person on the "By job" board: drag to another job or day, or click to change. */
function Person({ r, staff, onOpen, onDrag }: { r: RotaRow; staff: boolean; onOpen: () => void; onDrag: (d: Drag) => void }) {
  const auto = r.kind === "auto";
  const body = (
    <>
      <span aria-hidden className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold ${auto ? "bg-slate-100 text-slate-500" : "bg-slate-800 text-white"}`}>{initials(r.full_name)}</span>
      <span className="truncate">{firstName(r.full_name)}</span>
      {r.note && <StickyNote aria-label="Has a note" className="h-3 w-3 shrink-0 text-slate-400" />}
    </>
  );
  const cls = `flex w-full items-center gap-1.5 rounded-full border px-1.5 py-0.5 text-xs ${auto ? "border-dashed border-slate-300 text-slate-600" : "border-slate-200 bg-card text-slate-800 shadow-sm"}`;
  if (!staff) return <span className={cls} title={r.full_name}>{body}</span>;
  return (
    <button type="button" draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = "move"; onDrag({ employee_id: r.employee_id, ...(choiceOf(r) ?? { choice: "" }) }); }}
      onClick={onOpen} title={`${r.full_name}${auto ? " (from their job assignment)" : ""}. Drag to move, or click to change.`}
      className={`${cls} cursor-grab hover:border-brand-500 active:cursor-grabbing`}>{body}</button>
  );
}

/** The week as a board, by person or by job. Managers click to change a day, or drag on a computer. */
export function RotaBoard({ rows, days, today, jobs, staff }: { rows: RotaRow[]; days: string[]; today: string; jobs: Job[]; staff: boolean }) {
  const people = [...new Map(rows.map((r) => [r.employee_id, r.full_name])).entries()];
  const byKey = new Map(rows.map((r) => [`${r.employee_id}|${r.day}`, r]));
  const [view, setView] = useState<View>("person");
  const [phoneDay, setPhoneDay] = useState(days.includes(today) ? today : days[0]);
  const [edit, setEdit] = useState<Edit>();
  const [adding, setAdding] = useState<{ job: Job; day: string }>();
  const [toast, setToast] = useState<string>();
  const [over, setOver] = useState<string>();
  const [, start] = useTransition();
  const drag = useRef<Drag | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const addDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => { try { const v = localStorage.getItem("rota-view"); if (v === "job" || v === "person") setView(v); } catch {} }, []);
  const pickView = (v: View) => { setView(v); try { localStorage.setItem("rota-view", v); } catch {} };
  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(undefined), 2500); };
  const open = (id: string, name: string, day: string) => { setEdit({ id, name, day, cell: byKey.get(`${id}|${day}`) }); dialog.current?.showModal(); };
  const done = (msg: string) => { dialog.current?.close(); addDialog.current?.close(); flash(msg); };

  /** Save straight from a drag or the add list: same checks on the server as the pop-up. */
  const save = (employee_id: string, day: string, d: Drag) => start(async () => {
    const fd = new FormData();
    fd.set("employee_id", employee_id); fd.set("day", day); fd.set("choice", d.choice); if (d.place) fd.set("place", d.place);
    const r = await setRotaCell(undefined, fd);
    if (r?.error) flash(r.error);
  });
  const dropZone = (key: string, onDrop: (d: Drag) => void) => staff ? {
    onDragOver: (e: React.DragEvent) => { if (drag.current) { e.preventDefault(); setOver(key); } },
    onDragLeave: () => setOver((o) => (o === key ? undefined : o)),
    onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(undefined); const d = drag.current; drag.current = null; if (d?.choice) { onDrop(d); flash("Saved."); } },
  } : {};
  const hi = (key: string) => (over === key ? "ring-2 ring-brand-500 ring-offset-1" : "");

  const personCell = (id: string, name: string, day: string) => {
    const c = byKey.get(`${id}|${day}`);
    const from = choiceOf(c);
    return staff ? (
      <button type="button" onClick={() => open(id, name, day)} draggable={!!from}
        onDragStart={(e) => { if (from) { e.dataTransfer.effectAllowed = "copy"; drag.current = from; } }}
        aria-label={`${name}, ${dayLong(day)}: ${c?.label ?? "nothing set"}. Change`}
        className="group block w-full rounded-md transition hover:brightness-[0.98] focus-visible:outline-2 focus-visible:outline-brand-500">
        <Chip c={c} staff />
      </button>
    ) : <Chip c={c} staff={false} />;
  };

  const peopleIn = (g: JobRow, day: string) => (
    <div className="flex flex-col gap-1">
      {g.cells[day].map((r) => <Person key={r.employee_id} r={r} staff={staff} onOpen={() => open(r.employee_id, r.full_name, day)} onDrag={(d) => (drag.current = d)} />)}
      {staff && g.kind === "job" && (
        <button type="button" onClick={() => { setAdding({ job: jobs.find((j) => j.id === g.jobId) ?? { id: g.jobId!, name: g.label }, day }); addDialog.current?.showModal(); }}
          aria-label={`Add people to ${g.label} on ${dayLong(day)}`}
          className="flex h-6 items-center justify-center rounded-full text-slate-300 hover:bg-slate-100 hover:text-slate-600"><Plus aria-hidden className="h-3.5 w-3.5" /></button>
      )}
    </div>
  );
  // Dropping a person on a job row puts them on that job that day; on "Not placed" clears their day.
  const jobDrop = (g: JobRow, day: string) => dropZone(`${g.key}|${day}`, (d) => {
    if (!d.employee_id) return;
    if (g.kind === "job") save(d.employee_id, day, { choice: `job:${g.jobId}` });
    else if (g.kind === "none") save(d.employee_id, day, { choice: "clear" });
  });
  const groups = view === "job" ? groupByJob(rows, jobs, days) : [];
  const rowLabel = (g: JobRow) => (
    <span className="flex items-center gap-2">
      {g.kind === "job" ? <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${jobTone(g.jobId!).dot}`} />
        : g.kind === "leave" ? <Palmtree aria-hidden className="h-3.5 w-3.5 shrink-0 text-amber-600" />
        : g.kind === "place" ? <MapPin aria-hidden className="h-3.5 w-3.5 shrink-0 text-slate-500" /> : <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full border border-dashed border-amber-500" />}
      <span className={`line-clamp-2 font-medium ${g.kind === "none" ? "text-amber-800" : "text-slate-900"}`}>{g.label}</span>
    </span>
  );

  const dayHead = (d: string) => {
    const gaps = notPlaced(rows, d);
    return (
      <th key={d} className={`pb-2 text-center text-xs font-medium ${d === today ? "text-brand-700" : weekend(d) ? "text-slate-400" : "text-slate-500"}`}>
        <span className="block">{dayShort(d)}</span>
        <span className={`mx-auto mt-0.5 grid h-7 w-7 place-items-center rounded-full text-sm font-semibold ${d === today ? "bg-brand-600 text-white" : "text-slate-800"}`}>{dayNum(d)}</span>
        <span className={`mt-1 block text-[11px] ${gaps ? "font-medium text-amber-700" : "text-transparent"}`}>{gaps ? `${gaps} not placed` : "·"}</span>
      </th>
    );
  };
  const dayPicker = (
    <div className="-mx-1 flex gap-1 overflow-x-auto pb-2 sm:max-w-xl" role="tablist" aria-label="Day">
      {days.map((d) => {
        const gaps = notPlaced(rows, d);
        return (
          <button key={d} type="button" role="tab" aria-selected={d === phoneDay} onClick={() => setPhoneDay(d)}
            className={`relative flex min-w-12 flex-1 flex-col items-center rounded-xl px-2 py-1.5 text-xs ${d === phoneDay ? "bg-brand-600 text-white" : d === today ? "bg-brand-50 text-brand-700" : "text-slate-600"}`}>
            <span>{dayShort(d)}</span><span className="text-base font-semibold">{dayNum(d)}</span>
            {gaps > 0 && <span aria-label={`${gaps} not placed`} className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-500" />}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Show the week" className="inline-flex rounded-full bg-slate-100 p-1 text-sm">
          {(["person", "job"] as const).map((v) => (
            <button key={v} type="button" role="radio" aria-checked={view === v} onClick={() => pickView(v)}
              className={`rounded-full px-4 py-1.5 font-medium ${view === v ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
              {v === "person" ? "By person" : "By job"}
            </button>
          ))}
        </div>
        {staff && <p className="hidden items-center gap-1 text-xs text-slate-500 xl:flex"><GripVertical aria-hidden className="h-3.5 w-3.5" />{view === "job" ? "Drag people between jobs and days." : "Drag a day onto another to copy it."}</p>}
      </div>

      {view === "person" ? (
        <>
          <div className="xl:hidden">
            {dayPicker}
            <ul className="mt-2 space-y-2">
              {people.map(([id, name]) => (
                <li key={id} className="flex items-center gap-3">
                  <span className="w-28 shrink-0 truncate text-sm font-medium text-slate-900 sm:w-48">{name}</span>
                  <div className="min-w-0 flex-1">{personCell(id, name, phoneDay)}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden xl:block">
            <table className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1 text-sm">
              <thead><tr><th className="w-44 text-left align-bottom text-xs font-medium text-slate-500">Name</th>{days.map(dayHead)}</tr></thead>
              <tbody>
                {people.map(([id, name]) => (
                  <tr key={id} className="align-top">
                    <td className="py-1 pr-2">
                      <span className="flex items-center gap-2">
                        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(name)}</span>
                        <span className="truncate font-medium text-slate-900">{name}</span>
                      </span>
                    </td>
                    {days.map((d) => (
                      <td key={d} className={`rounded-md p-0.5 ${d === today ? "bg-brand-50/60" : weekend(d) ? "bg-slate-50/70" : ""} ${hi(`${id}|${d}`)}`}
                        {...dropZone(`${id}|${d}`, (drop) => save(id, d, drop))}>
                        {personCell(id, name, d)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="xl:hidden">
            {dayPicker}
            <ul className="mt-2 divide-y divide-slate-100">
              {groups.filter((g) => g.cells[phoneDay].length > 0 || (staff && g.kind === "job")).map((g) => (
                <li key={g.key} className="flex items-start gap-3 py-2">
                  <div className="w-36 shrink-0 pt-0.5 text-sm sm:w-56">{rowLabel(g)}</div>
                  <div className="min-w-0 flex-1">{peopleIn(g, phoneDay)}</div>
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden xl:block">
            <table className="w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-1 text-sm">
              <thead><tr><th className="w-48 text-left align-bottom text-xs font-medium text-slate-500">Job</th>{days.map(dayHead)}</tr></thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.key} className="align-top">
                    <td className={`rounded-l-md py-1.5 pl-2 pr-2 text-sm ${g.kind === "none" ? "bg-amber-50/60" : ""}`}>{rowLabel(g)}</td>
                    {days.map((d) => (
                      <td key={d} className={`rounded-md p-1 ${g.kind === "none" ? "bg-amber-50/60" : d === today ? "bg-brand-50/60" : weekend(d) ? "bg-slate-50/70" : ""} ${hi(`${g.key}|${d}`)}`} {...jobDrop(g, d)}>
                        {peopleIn(g, d)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-slate-200 border-l-4 border-l-sky-500 bg-card" />Set on the rota (colour = job)</span>
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-dashed border-slate-300 border-l-4 border-l-sky-500" />From their job assignment</span>
        <span className="flex items-center gap-1.5"><span className="h-3.5 w-5 rounded-sm border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50" />On leave</span>
      </p>

      {staff && (
        <>
          <dialog ref={dialog} onClose={() => setEdit(undefined)} aria-label="Change rota day"
            className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-card p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
            {edit && <Editor key={`${edit.id}|${edit.day}`} edit={edit} jobs={jobs} onDone={done} onCancel={() => dialog.current?.close()} />}
          </dialog>
          <dialog ref={addDialog} onClose={() => setAdding(undefined)} aria-label="Add people to a job"
            className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-2xl bg-card p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
            {adding && <AddPeople key={`${adding.job.id}|${adding.day}`} job={adding.job} day={adding.day} rows={rows} onSave={save} onDone={done} onCancel={() => addDialog.current?.close()} />}
          </dialog>
        </>
      )}
      {toast && <p role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-lg md:bottom-8">✓ {toast}</p>}
    </>
  );
}

/** Tick people to put on a job for one day. */
function AddPeople({ job, day, rows, onSave, onDone, onCancel }: { job: Job; day: string; rows: RotaRow[]; onSave: (id: string, day: string, d: Drag) => void; onDone: (m: string) => void; onCancel: () => void }) {
  const options = rows.filter((r) => r.day === day && r.job_id !== job.id);
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <div className="p-5">
      <h2 className="text-lg font-semibold">Add people to {job.name}</h2>
      <p className="text-sm text-slate-500">{dayLong(day)}</p>
      <ul className="mt-4 max-h-72 space-y-1 overflow-y-auto">
        {options.map((r) => (
          <li key={r.employee_id}>
            <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm ${picked.includes(r.employee_id) ? "border-brand-600 bg-brand-50" : "border-slate-200 hover:border-slate-300"}`}>
              <input type="checkbox" checked={picked.includes(r.employee_id)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, r.employee_id] : p.filter((x) => x !== r.employee_id)))} className="h-4 w-4" />
              <span className="flex-1 font-medium">{r.full_name}</span>
              <span className="truncate text-xs text-slate-500">{r.kind === "none" ? "Not placed" : r.label}</span>
            </label>
          </li>
        ))}
        {options.length === 0 && <li className="text-sm text-slate-500">Everyone is already on this job that day.</li>}
      </ul>
      <div className="mt-4 flex items-center gap-2">
        <button type="button" disabled={!picked.length} onClick={() => { picked.forEach((id) => onSave(id, day, { choice: `job:${job.id}` })); onDone(`Added ${picked.length} to ${job.name}.`); }}
          className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-50">Add {picked.length || ""}</button>
        <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
      </div>
    </div>
  );
}

function Editor({ edit, jobs, onDone, onCancel }: { edit: Edit; jobs: Job[]; onDone: (msg: string) => void; onCancel: () => void }) {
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
