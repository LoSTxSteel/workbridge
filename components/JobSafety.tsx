import { CheckCircle2, CircleAlert, Download } from "lucide-react";
import { Badge, type Tone } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { docStatus, SAFETY_KINDS, type SafetyKind, type Section } from "@/lib/safety";
import { SafetyDocForm, SignForm } from "@/app/(app)/safety/forms";

type Doc = { id: string; kind: SafetyKind; title: string; sections: Section[]; document_id: string | null; version: number; updated_at: string };
type Signoff = { safety_doc_id: string; version: number; employee_id: string; signed_name: string; signed_at: string };
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

async function load(jobId: string) {
  const supabase = await createClient();
  const [docsQ, signQ] = await Promise.all([
    supabase.from("safety_docs").select("id, kind, title, sections, document_id, version, updated_at").eq("job_id", jobId),
    supabase.from("safety_signoffs").select("safety_doc_id, version, employee_id, signed_name, signed_at").eq("job_id", jobId),
  ]);
  return { supabase, docs: (docsQ.data ?? []) as Doc[], signoffs: (signQ.data ?? []) as Signoff[] };
}

function DocBody({ doc }: { doc: Doc }) {
  return (
    <div className="space-y-3 text-sm">
      {doc.sections.map((s, i) => (
        <div key={i}><p className="font-semibold text-slate-900">{s.heading}</p><p className="whitespace-pre-line text-slate-700">{s.text}</p></div>
      ))}
      {doc.document_id && <a href={`/documents/${doc.document_id}?view`} target="_blank" rel="noopener" className="inline-block font-semibold text-brand-600 hover:text-brand-500">Open the attached document</a>}
    </div>
  );
}

/** Job page "Safety" tab for managers: write the RAMS and site induction, and see who has signed the current version. */
export async function JobSafety({ jobId }: { jobId: string }) {
  const { supabase, docs, signoffs } = await load(jobId);
  const [teamQ, filesQ] = await Promise.all([
    supabase.from("job_assignments").select("employee:employees(id, full_name)").eq("job_id", jobId),
    supabase.from("job_documents").select("id, name").eq("job_id", jobId).is("diary_id", null).order("created_at"),
  ]);
  const team = ((teamQ.data ?? []) as unknown as { employee: { id: string; full_name: string } | null }[]).flatMap((t) => (t.employee ? [t.employee] : []));
  const files = ((filesQ.data ?? []) as { id: string; name: string }[]);
  return (
    <div className="grid gap-5 lg:col-span-3 lg:grid-cols-2">
      {(Object.keys(SAFETY_KINDS) as SafetyKind[]).map((kind) => {
        const doc = docs.find((d) => d.kind === kind);
        const s = docStatus(team.map((e) => e.id), doc, signoffs);
        const signed = (empId: string) => signoffs.find((x) => doc && x.safety_doc_id === doc.id && x.version === doc.version && x.employee_id === empId);
        const [tone, text]: [Tone, string] = s.state === "missing" ? ["red", "Not written yet"] : s.state === "no_team" ? ["grey", "Nobody on this job"] : s.state === "done" ? ["green", "Everyone has signed"] : ["amber", `${s.signed} of ${s.total} signed`];
        return (
          <section key={kind} className="rounded-lg border border-slate-200 bg-card">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-slate-900">{SAFETY_KINDS[kind].label}</h2>
                <p className="mt-0.5 text-sm text-slate-500">{doc ? `${doc.title} · version ${doc.version}, updated ${when(doc.updated_at)}` : "Fill in the template, or attach your own document."}</p>
              </div>
              <Badge tone={tone}>{text}</Badge>
            </div>
            <div className="space-y-4 p-5">
              {doc && s.total > 0 && (
                <div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuemin={0} aria-valuemax={s.total} aria-valuenow={s.signed} aria-label={`${s.signed} of ${s.total} signed`}>
                    <div className={`h-full ${s.state === "done" ? "bg-emerald-500" : "bg-amber-500"}`} style={{ width: `${(100 * s.signed) / s.total}%` }} />
                  </div>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {team.map((e) => {
                      const x = signed(e.id);
                      return (
                        <li key={e.id} title={x ? `Signed ${when(x.signed_at)}` : "Not signed yet"}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${x ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>
                          {x ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <CircleAlert className="h-3.5 w-3.5" aria-hidden />}{e.full_name}<span className="sr-only">{x ? ", signed" : ", not signed"}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {doc && <a href={`/safety/export/signoffs/${doc.id}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600 hover:text-brand-500"><Download className="h-4 w-4" aria-hidden />Download with sign-off sheet (PDF)</a>}
              {doc && <details><summary className="cursor-pointer text-sm font-semibold text-slate-700">Read it</summary><div className="mt-3"><DocBody doc={doc} /></div></details>}
              <details>
                <summary className={doc ? "cursor-pointer text-sm font-semibold text-brand-600" : "inline-flex cursor-pointer list-none items-center rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500"}>{doc ? "Edit (everyone will need to sign again)" : `Write the ${SAFETY_KINDS[kind].label}`}</summary>
                <div className="mt-3"><SafetyDocForm jobId={jobId} kind={kind} title={doc?.title} sections={doc?.sections} documentId={doc?.document_id} docs={files} /></div>
              </details>
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** My jobs: read the RAMS and site induction for a job and sign them. Opens by itself when something needs signing. */
export async function MySafety({ jobId, employeeId, name }: { jobId: string; employeeId: string | null; name: string }) {
  const { docs, signoffs } = await load(jobId);
  const isSigned = (doc: Doc) => signoffs.some((s) => s.safety_doc_id === doc.id && s.version === doc.version && s.employee_id === employeeId);
  const todo = docs.filter((d) => !isSigned(d)).length;
  return (
    <details open={todo > 0} className="mt-4 border-t border-slate-100 pt-3">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-brand-600">
        RAMS and site induction
        {docs.length === 0 ? <Badge tone="grey">None yet</Badge> : todo ? <Badge tone="amber">{todo} to sign</Badge> : <Badge tone="green">Signed</Badge>}
      </summary>
      <div className="mt-3 space-y-5">
        {docs.length === 0 && <p className="text-sm text-slate-500">Your manager hasn&apos;t added a RAMS or site induction for this job yet.</p>}
        {docs.map((doc) => {
          const mine = signoffs.find((s) => s.safety_doc_id === doc.id && s.version === doc.version && s.employee_id === employeeId);
          return (
            <div key={doc.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900">{SAFETY_KINDS[doc.kind].label}: {doc.title}</p>
                {mine ? <Badge tone="green">Signed</Badge> : <Badge tone="amber">Please sign</Badge>}
              </div>
              {mine ? (
                <>
                  <p className="flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" aria-hidden />You signed this on {when(mine.signed_at)}.</p>
                  <details><summary className="cursor-pointer text-sm font-medium text-slate-600">Read it again</summary><div className="mt-3"><DocBody doc={doc} /></div></details>
                </>
              ) : (
                <>
                  <DocBody doc={doc} />
                  {employeeId ? <SignForm docId={doc.id} jobId={jobId} version={doc.version} name={name} />
                    : <p className="text-sm text-amber-700">Your login isn&apos;t linked to an employee record, so you can&apos;t sign. Ask your manager.</p>}
                </>
              )}
            </div>
          );
        })}
      </div>
    </details>
  );
}
