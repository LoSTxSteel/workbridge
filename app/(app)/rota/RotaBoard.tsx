"use client";

import { useRef, useState, useTransition } from "react";
import { Check, MapPin, Palmtree, Plus, StickyNote } from "lucide-react";
import { jobTone, PLACES, type RotaEntry } from "@/lib/rota";
import { setRotaCell } from "./actions";

export type RotaRow = RotaEntry;
type Target = { id: string; name: string; day: string };
// One day (cell set, so the form starts from what's there) or several picked with "Select several".
type Edit = { targets: Target[]; cell?: RotaRow };
type Job = { id: string; name: string };

const dayLong = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const dayShort = (d: string) => new Date(`${d}T00:00:00`).toLocaleDateString("en-GB", { weekday: "short" });
const dayNum = (d: string) => new Date(`${d}T00:00:00`).getDate();
const weekend = (d: string) => [0, 6].includes(new Date(`${d}T00:00:00`).getDay());
const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** One day for one person: a coloured block saying where they are, or nothing. */
function Block({ c }: { c?: RotaRow }) {
  if (!c || c.kind === "none") return null;
  const look = c.kind === "leave" ? "bg-amber-50 text-amber-950 border-l-amber-400 dark:text-amber-100"
    : c.kind === "place" ? "bg-slate-100 text-slate-800 border-l-slate-400"
    : jobTone(c.job_id ?? "").block;
  return (
    <span className={`block w-full rounded-md border-l-[3px] px-2 py-1.5 text-left text-xs leading-snug ${look}`}>
      <span className="flex items-start gap-1 font-medium">
        {c.kind === "place" && <MapPin aria-hidden className="mt-px h-3.5 w-3.5 shrink-0 opacity-70" />}
        {c.kind === "leave" && <Palmtree aria-hidden className="mt-px h-3.5 w-3.5 shrink-0 opacity-70" />}
        <span className="line-clamp-2 break-words">{c.label}</span>
      </span>
      {c.note && <span className="mt-0.5 flex items-center gap-1 opacity-70"><StickyNote aria-hidden className="h-3 w-3 shrink-0" /><span className="truncate">{c.note}</span></span>}
    </span>
  );
}

/** Where everyone is this week. Managers click any day to change it. */
export function RotaBoard({ rows, days, today, jobs, staff }: { rows: RotaRow[]; days: string[]; today: string; jobs: Job[]; staff: boolean }) {
  const people = [...new Map(rows.map((r) => [r.employee_id, r.full_name])).entries()];
  const byKey = new Map(rows.map((r) => [`${r.employee_id}|${r.day}`, r]));
  const [phoneDay, setPhoneDay] = useState(days.includes(today) ? today : days[0]);
  const [edit, setEdit] = useState<Edit>();
  const [toast, setToast] = useState<string>();
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Map<string, Target>>(new Map());
  const dialog = useRef<HTMLDialogElement>(null);

  const open = (e: Edit) => { setEdit(e); dialog.current?.showModal(); };
  const done = (msg: string) => {
    dialog.current?.close(); setToast(msg); setTimeout(() => setToast(undefined), 2500);
    setPicked(new Map()); setSelecting(false);
  };
  const toggle = (t: Target) => setPicked((m) => { const n = new Map(m); const k = `${t.id}|${t.day}`; if (n.has(k)) n.delete(k); else n.set(k, t); return n; });
  const stopSelecting = () => { setSelecting(false); setPicked(new Map()); };

  const cell = (id: string, name: string, day: string) => {
    const c = byKey.get(`${id}|${day}`);
    const empty = !c || c.kind === "none";
    if (!staff) return empty ? <span className="block py-1.5 text-center text-xs text-slate-300">–</span> : <Block c={c} />;
    const on = picked.has(`${id}|${day}`);
    return (
      <button type="button" aria-pressed={selecting ? on : undefined}
        onClick={() => (selecting ? toggle({ id, name, day }) : open({ targets: [{ id, name, day }], cell: c }))}
        aria-label={`${name}, ${dayLong(day)}: ${empty ? "nothing set" : c!.label}. ${selecting ? (on ? "Selected" : "Select") : "Change"}`}
        className={`group relative block min-h-9 w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-brand-500 ${on ? "ring-2 ring-brand-600 ring-offset-1" : ""}`}>
        {empty
          ? <span className={`flex min-h-9 items-center justify-center gap-1 rounded-md text-xs ${selecting ? "border border-dashed border-slate-300 text-slate-400" : "text-transparent group-hover:bg-slate-50 group-hover:text-slate-500 group-focus-visible:text-slate-500"}`}>{selecting ? (on ? "" : "Select") : <><Plus aria-hidden className="h-3.5 w-3.5" />Add</>}</span>
          : <span className="block w-full transition group-hover:brightness-95"><Block c={c} /></span>}
        {on && <span aria-hidden className="absolute -right-1 -top-1 grid h-4 w-4 place-items-center rounded-full bg-brand-600 text-white"><Check className="h-3 w-3" /></span>}
      </button>
    );
  };

  return (
    <>
      {staff && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-2.5 text-sm">
          <p className="text-slate-500">{selecting ? "Tick every day that should be the same, then press Set where." : "Click a day to change it, or select several to set them all at once."}</p>
          <button type="button" onClick={() => (selecting ? stopSelecting() : setSelecting(true))} aria-pressed={selecting}
            className={`rounded-full px-3 py-1.5 font-medium ${selecting ? "bg-slate-100 text-slate-700 hover:bg-slate-200" : "border border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
            {selecting ? "Cancel" : "Select several"}
          </button>
        </div>
      )}
      {/* Phones: one day at a time. */}
      <div className="md:hidden">
        <div className="flex gap-1 overflow-x-auto border-b border-slate-200 px-4 pb-3 pt-4" role="tablist" aria-label="Day">
          {days.map((d) => (
            <button key={d} type="button" role="tab" aria-selected={d === phoneDay} onClick={() => setPhoneDay(d)}
              className={`flex min-w-12 flex-1 flex-col items-center rounded-lg px-2 py-1.5 text-xs ${d === phoneDay ? "bg-brand-600 text-white" : d === today ? "text-brand-700" : weekend(d) ? "text-slate-400" : "text-slate-600"}`}>
              <span>{dayShort(d)}</span><span className="text-base font-semibold">{dayNum(d)}</span>
            </button>
          ))}
        </div>
        <p className="px-4 pt-3 text-sm font-medium text-slate-900">{dayLong(phoneDay)}{phoneDay === today && <span className="ml-2 text-xs font-normal text-brand-700">Today</span>}</p>
        <ul className="divide-y divide-slate-100 px-4 pb-2">
          {people.map(([id, name]) => (
            <li key={id} className="flex items-center gap-3 py-2">
              <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(name)}</span>
              <span className="w-28 shrink-0 truncate text-sm font-medium text-slate-900 sm:w-44">{name}</span>
              <div className="min-w-0 flex-1">{cell(id, name, phoneDay)}</div>
            </li>
          ))}
        </ul>
      </div>

      {/* Tablets, laptops and bigger: the whole week. */}
      <table className="hidden w-full table-fixed border-collapse text-sm md:table">
        <colgroup>
          <col className="w-36 lg:w-44 2xl:w-52" />
          {days.map((d) => <col key={d} className={weekend(d) ? "w-[9%]" : undefined} />)}
        </colgroup>
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-3 py-3 text-left text-xs font-medium text-slate-500 2xl:px-4">Team</th>
            {days.map((d) => (
              <th key={d} className={`border-l border-slate-100 px-1.5 py-3 text-left font-medium lg:px-2 ${weekend(d) ? "bg-slate-50" : ""}`}>
                <span className={`text-xs ${d === today ? "text-brand-700" : "text-slate-500"}`}>{dayShort(d)}{d === today && " · Today"}</span>
                <span className={`block text-lg font-semibold leading-tight ${d === today ? "text-brand-700" : weekend(d) ? "text-slate-400" : "text-slate-900"}`}>{dayNum(d)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {people.map(([id, name]) => (
            <tr key={id} className="border-b border-slate-100 last:border-b-0">
              <td className="px-3 py-2 2xl:px-4">
                <span className="flex items-center gap-2.5">
                  <span aria-hidden className="hidden h-8 w-8 shrink-0 lg:grid place-items-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600">{initials(name)}</span>
                  <span className="truncate font-medium text-slate-900">{name}</span>
                </span>
              </td>
              {days.map((d) => (
                <td key={d} className={`border-l border-slate-100 p-1 align-top lg:p-1.5 ${weekend(d) ? "bg-slate-50" : d === today ? "bg-brand-50/40 dark:bg-brand-500/10" : ""}`}>{cell(id, name, d)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {staff && (
        <dialog ref={dialog} onClose={() => setEdit(undefined)} aria-label="Change rota day"
          className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-card p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
          {edit && <Editor key={edit.targets.map((t) => `${t.id}|${t.day}`).join()} edit={edit} jobs={jobs} onDone={done} onCancel={() => dialog.current?.close()} />}
        </dialog>
      )}
      {selecting && picked.size > 0 && (
        <div role="region" aria-label="Selected days" className="fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full bg-slate-900 py-2 pl-5 pr-2 text-sm text-card shadow-lg md:bottom-8">
          <span className="font-medium">{picked.size} selected</span>
          <button type="button" onClick={() => open({ targets: [...picked.values()] })} className="rounded-full bg-brand-600 px-4 py-1.5 font-semibold text-white hover:bg-brand-500">Set where…</button>
          <button type="button" onClick={() => setPicked(new Map())} className="rounded-full px-3 py-1.5 font-medium opacity-80 hover:opacity-100">Clear</button>
        </div>
      )}
      {toast && <p role="status" className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-card shadow-lg md:bottom-8">✓ {toast}</p>}
    </>
  );
}

function Editor({ edit, jobs, onDone, onCancel }: { edit: Edit; jobs: Job[]; onDone: (msg: string) => void; onCancel: () => void }) {
  const c = edit.cell;
  const many = edit.targets.length > 1;
  const start = c?.kind === "job" || c?.kind === "auto" ? `job:${c.job_id}` : c?.kind === "place" ? (PLACES.includes(c.label ?? "") ? c.label! : "other") : "";
  const [choice, setChoice] = useState(start);
  const [error, setError] = useState<string>();
  const [pending, start_] = useTransition();
  const set = !many && (c?.kind === "job" || c?.kind === "place");
  const people = [...new Set(edit.targets.map((t) => t.name))];
  const dayCount = new Set(edit.targets.map((t) => t.day)).size;

  // Same server check as always, once per day picked. Stops at the first refusal and says how many were saved.
  const submit = (fd: FormData, clear = false) => start_(async () => {
    setError(undefined);
    let saved = 0;
    for (const t of edit.targets) {
      const one = new FormData();
      one.set("employee_id", t.id); one.set("day", t.day); one.set("choice", clear ? "clear" : String(fd.get("choice") ?? ""));
      one.set("place", String(fd.get("place") ?? "")); one.set("note", String(fd.get("note") ?? ""));
      const r = await setRotaCell(undefined, one);
      if (r?.error) { setError(saved ? `${saved} saved, then: ${r.error}` : r.error); return; }
      saved++;
    }
    onDone(clear ? "Cleared." : many ? `Saved ${saved} days.` : "Saved.");
  });
  const pill = (value: string, label: string, extra = "") => (
    <label key={value} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${choice === value ? "border-brand-600 bg-brand-50 font-semibold text-brand-700 dark:bg-brand-500/15" : "border-slate-200 hover:border-slate-300"} ${extra}`}>
      <input type="radio" name="choice" value={value} checked={choice === value} onChange={() => setChoice(value)} className="sr-only" />
      {value.startsWith("job:") && <span aria-hidden className={`h-2.5 w-2.5 shrink-0 rounded-full ${jobTone(value.slice(4)).dot}`} />}
      <span className="truncate">{label}</span>
    </label>
  );

  return (
    <div className="p-5">
      <h2 className="text-lg font-semibold">{many ? `${edit.targets.length} days selected` : edit.targets[0].name}</h2>
      <p className="text-sm text-slate-500">
        {many ? `${people.length === 1 ? people[0] : `${people.length} people`} · ${dayCount === 1 ? dayLong(edit.targets[0].day) : `${dayCount} days`}`
          : `${dayLong(edit.targets[0].day)}${c?.kind === "leave" ? " · on approved leave" : ""}`}
      </p>
      {many && <p className="mt-2 line-clamp-2 text-xs text-slate-500">{people.join(", ")}</p>}
      <form onSubmit={(e) => { e.preventDefault(); submit(new FormData(e.currentTarget)); }} className="mt-4 space-y-4">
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
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button disabled={!choice || pending} aria-busy={pending} className="rounded-full bg-brand-600 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-50">{pending ? "Saving…" : many ? `Save all ${edit.targets.length}` : "Save"}</button>
          <button type="button" onClick={onCancel} className="rounded-full px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">Cancel</button>
          {(set || many) && <button type="button" disabled={pending} onClick={() => submit(new FormData(), true)} className="ml-auto rounded-full px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">{many ? "Clear all" : "Clear day"}</button>}
        </div>
      </form>
    </div>
  );
}
