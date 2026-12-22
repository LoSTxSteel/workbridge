"use client";

import { useActionState, useState } from "react";
import { reportAccident, saveSafetyDoc, saveToolboxTalk, signSafetyDoc, type SafetyState } from "./actions";
import { RIDDOR, SAFETY_KINDS, TOOLBOX_TOPICS, type SafetyKind, type Section } from "@/lib/safety";

const field = "mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 text-base text-slate-900 sm:text-sm";
const label = "block text-sm font-medium text-slate-700";
const button = "rounded-md bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60";
type Opt = { id: string; name: string };

function Result({ state }: { state: SafetyState }) {
  return (
    <p aria-live="polite" className="text-sm">
      {state?.error && <span role="alert" className="text-red-600">{state.error}</span>}
      {state?.ok && <span className="text-emerald-700">{state.ok}</span>}
    </p>
  );
}
const today = () => new Date().toLocaleDateString("en-CA");

export function AccidentForm({ jobs, showRiddor }: { jobs: Opt[]; showRiddor: boolean }) {
  const [state, action, pending] = useActionState(reportAccident, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className={label}>Date<input type="date" name="date" required defaultValue={today()} max={today()} className={field} /></label>
      <label className={label}>Time (roughly)<input type="time" name="time" required defaultValue="12:00" className={field} /></label>
      <label className={label}>Job or site
        <select name="job_id" className={field} defaultValue="">
          <option value="">Not on a job / other</option>
          {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
        </select>
      </label>
      <label className={label}>Exactly where<input name="location" maxLength={300} placeholder="e.g. Plot 9 trench, near the gate" className={field} /></label>
      <label className={label}>Name of the person hurt<input name="injured_name" required maxLength={120} className={field} /></label>
      <label className={label}>They are
        <select name="injured_is_worker" className={field}><option value="worker">A worker</option><option value="public">A member of the public / visitor</option></select>
      </label>
      <label className={`${label} sm:col-span-2`}>What happened<textarea name="what_happened" required rows={4} maxLength={4000} className={field} /></label>
      <label className={label}>The injury<textarea name="injury" rows={2} maxLength={1000} placeholder="e.g. cut to left hand" className={field} /></label>
      <label className={label}>First aid or treatment given<textarea name="first_aid" rows={2} maxLength={1000} className={field} /></label>
      <label className={label}>Witnesses<input name="witnesses" maxLength={500} className={field} /></label>
      {showRiddor ? (
        <label className={label}>Reportable to the HSE (RIDDOR)?
          <select name="riddor" defaultValue="unsure" className={field}>{Object.entries(RIDDOR).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        </label>
      ) : <input type="hidden" name="riddor" value="unsure" />}
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={button}>{pending ? "Saving…" : "Report accident"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function ToolboxForm({ jobs, employees, by }: { jobs: Opt[]; employees: Opt[]; by: string }) {
  const [state, action, pending] = useActionState(saveToolboxTalk, undefined);
  const [notes, setNotes] = useState("");
  const [topic, setTopic] = useState("");
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <label className={`${label} sm:col-span-2`}>Topic
        <input name="topic" list="toolbox-topics" required maxLength={200} value={topic} placeholder="Pick a ready-made topic or type your own"
          onChange={(e) => { setTopic(e.target.value); const t = TOOLBOX_TOPICS.find((x) => x.topic === e.target.value); if (t && !notes) setNotes(t.notes); }} className={field} />
        <datalist id="toolbox-topics">{TOOLBOX_TOPICS.map((t) => <option key={t.topic} value={t.topic} />)}</datalist>
      </label>
      <label className={`${label} sm:col-span-2`}>Key points covered<textarea name="notes" rows={4} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} /></label>
      <label className={label}>Date<input type="date" name="given_on" required defaultValue={today()} className={field} /></label>
      <label className={label}>Given by<input name="given_by" maxLength={120} defaultValue={by} className={field} /></label>
      <label className={label}>Job (optional)
        <select name="job_id" className={field} defaultValue=""><option value="">No particular job</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}</select>
      </label>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium text-slate-700">Who attended</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {employees.map((e) => (
            <label key={e.id} className="flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" name="attendee" value={e.id} className="h-4 w-4" />{e.name}</label>
          ))}
          {employees.length === 0 && <p className="text-sm text-slate-500">Add employees first.</p>}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className={button}>{pending ? "Saving…" : "Save toolbox talk"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function SafetyDocForm({ jobId, kind, title, sections, documentId, docs }: { jobId: string; kind: SafetyKind; title?: string; sections?: Section[]; documentId?: string | null; docs: Opt[] }) {
  const [state, action, pending] = useActionState(saveSafetyDoc.bind(null, jobId, kind), undefined);
  const tpl = SAFETY_KINDS[kind];
  const rows = sections?.length ? sections : tpl.sections;
  return (
    <form action={action} className="space-y-4">
      <label className={label}>Title<input name="title" maxLength={200} defaultValue={title ?? tpl.title} className={field} /></label>
      {rows.map((s, i) => (
        <label key={i} className={label}>
          <input type="hidden" name="heading" value={s.heading} />
          {s.heading}
          <textarea name="text" rows={3} maxLength={4000} defaultValue={s.text} className={field} />
        </label>
      ))}
      <label className={label}>Or attach your own {tpl.label} (upload it under Documents first)
        <select name="document_id" defaultValue={documentId ?? ""} className={field}>
          <option value="">No document attached</option>
          {docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>{pending ? "Saving…" : `Save ${tpl.label}`}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function SignForm({ docId, jobId, version, name }: { docId: string; jobId: string; version: number; name: string }) {
  const [state, action, pending] = useActionState(signSafetyDoc.bind(null, docId), undefined);
  if (state?.ok) return <p className="text-sm font-medium text-emerald-700">{state.ok}</p>;
  return (
    <form action={action} className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-3">
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="job_id" value={jobId} />
      <label className="flex items-start gap-2 text-sm text-slate-800"><input type="checkbox" name="confirm" required className="mt-0.5 h-4 w-4" />I have read and understood this, and I will follow it.</label>
      <label className={label}>Type your full name to sign<input name="signed_name" required minLength={2} maxLength={120} defaultValue={name} autoComplete="name" className={field} /></label>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>{pending ? "Signing…" : "Sign"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}
