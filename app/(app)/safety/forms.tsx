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

/** A numbered section of a longer form, so it reads as a few small steps. */
function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <fieldset className="rounded-lg border border-slate-200 p-4 sm:p-5">
      <legend className="flex items-center gap-2 px-1 text-sm font-semibold text-slate-900">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs text-white">{n}</span>{title}
      </legend>
      <div className="mt-2 grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export function AccidentForm({ jobs, showRiddor }: { jobs: Opt[]; showRiddor: boolean }) {
  const [state, action, pending] = useActionState(reportAccident, undefined);
  return (
    <form action={action} className="space-y-5">
      <Step n={1} title="When and where">
        <label className={label}>Date<input type="date" name="date" required defaultValue={today()} max={today()} className={field} /></label>
        <label className={label}>Time (roughly)<input type="time" name="time" required defaultValue="12:00" className={field} /></label>
        <label className={label}>Job or site
          <select name="job_id" className={field} defaultValue="">
            <option value="">Not on a job / somewhere else</option>
            {jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
          </select>
        </label>
        <label className={label}>Exactly where <span className="font-normal text-slate-400">(optional)</span><input name="location" maxLength={300} placeholder="e.g. Plot 9 trench, by the gate" className={field} /></label>
      </Step>
      <Step n={2} title="Who was hurt">
        <label className={label}>Their name<input name="injured_name" required maxLength={120} className={field} /></label>
        <label className={label}>They are
          <select name="injured_is_worker" className={field}><option value="worker">A worker</option><option value="public">A visitor or member of the public</option></select>
        </label>
      </Step>
      <Step n={3} title="What happened">
        <label className={`${label} sm:col-span-2`}>Describe what happened<textarea name="what_happened" required rows={4} maxLength={4000} placeholder="What were they doing, and what went wrong?" className={field} /></label>
        <label className={label}>The injury <span className="font-normal text-slate-400">(optional)</span><input name="injury" maxLength={1000} placeholder="e.g. cut to left hand" className={field} /></label>
        <label className={label}>Witnesses <span className="font-normal text-slate-400">(optional)</span><input name="witnesses" maxLength={500} className={field} /></label>
      </Step>
      <Step n={4} title="Treatment">
        <label className={`${label} sm:col-span-2`}>First aid or treatment given <span className="font-normal text-slate-400">(optional)</span><input name="first_aid" maxLength={1000} placeholder="e.g. cleaned and dressed on site, sent to A&E" className={field} /></label>
        {showRiddor ? (
          <label className={`${label} sm:col-span-2`}>Does it need reporting to the HSE (RIDDOR)?
            <select name="riddor" defaultValue="unsure" className={field}>{Object.entries(RIDDOR).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
          </label>
        ) : <input type="hidden" name="riddor" value="unsure" />}
      </Step>
      <div className="flex flex-wrap items-center gap-3">
        <button disabled={pending} className={button}>{pending ? "Saving…" : "Send report"}</button>
        <Result state={state} />
      </div>
    </form>
  );
}

export function ToolboxForm({ jobs, employees, teams, by }: { jobs: Opt[]; employees: Opt[]; teams: Record<string, string[]>; by: string }) {
  const [state, action, pending] = useActionState(saveToolboxTalk, undefined);
  const [topic, setTopic] = useState("");
  const [notes, setNotes] = useState("");
  const [jobId, setJobId] = useState("");
  const [ticked, setTicked] = useState<Set<string>>(new Set());
  const pick = (t: { topic: string; notes: string }) => { setTopic(t.topic); setNotes(t.notes); };
  const set = (ids: string[]) => setTicked(new Set(ids));
  return (
    <form action={action} className="space-y-5">
      <Step n={1} title="Topic">
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
          {TOOLBOX_TOPICS.map((t) => (
            <button key={t.topic} type="button" onClick={() => pick(t)} aria-pressed={topic === t.topic}
              className={`rounded-lg border px-3 py-2 text-left text-sm ${topic === t.topic ? "border-brand-600 bg-mint font-semibold text-brand-600" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}>{t.topic}</button>
          ))}
        </div>
        <label className={`${label} sm:col-span-2`}>Or type your own topic<input name="topic" required maxLength={200} value={topic} onChange={(e) => setTopic(e.target.value)} className={field} /></label>
        <label className={`${label} sm:col-span-2`}>Key points covered<textarea name="notes" rows={4} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} className={field} /></label>
      </Step>
      <Step n={2} title="When and where">
        <label className={label}>Date<input type="date" name="given_on" required defaultValue={today()} className={field} /></label>
        <label className={label}>Given by<input name="given_by" maxLength={120} defaultValue={by} className={field} /></label>
        <label className={`${label} sm:col-span-2`}>Job <span className="font-normal text-slate-400">(optional)</span>
          <select name="job_id" value={jobId} onChange={(e) => { setJobId(e.target.value); if (e.target.value && ticked.size === 0) set(teams[e.target.value] ?? []); }} className={field}>
            <option value="">No particular job</option>{jobs.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
          </select>
        </label>
      </Step>
      <Step n={3} title={`Who attended (${ticked.size})`}>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          {jobId && <button type="button" onClick={() => set(teams[jobId] ?? [])} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Tick the job&apos;s team</button>}
          <button type="button" onClick={() => set(employees.map((e) => e.id))} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Tick everyone</button>
          <button type="button" onClick={() => set([])} className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">Clear</button>
        </div>
        <div className="grid gap-2 sm:col-span-2 sm:grid-cols-3">
          {employees.map((e) => (
            <label key={e.id} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${ticked.has(e.id) ? "border-brand-600 bg-mint text-slate-900" : "border-slate-200 text-slate-700"}`}>
              <input type="checkbox" name="attendee" value={e.id} checked={ticked.has(e.id)} className="h-4 w-4"
                onChange={(ev) => { const n = new Set(ticked); if (ev.target.checked) n.add(e.id); else n.delete(e.id); setTicked(n); }} />{e.name}
            </label>
          ))}
          {employees.length === 0 && <p className="text-sm text-slate-500">Add employees first.</p>}
        </div>
      </Step>
      <div className="flex flex-wrap items-center gap-3">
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
