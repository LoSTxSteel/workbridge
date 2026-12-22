import { CheckCircle2, CircleAlert } from "lucide-react";
import { Card } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { SAFETY_KINDS, type SafetyKind, type Section } from "@/lib/safety";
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
    <>
      {(Object.keys(SAFETY_KINDS) as SafetyKind[]).map((kind) => {
        const doc = docs.find((d) => d.kind === kind);
        const signed = (empId: string) => signoffs.find((s) => doc && s.safety_doc_id === doc.id && s.version === doc.version && s.employee_id === empId);
        const missing = doc ? team.filter((e) => !signed(e.id)).length : 0;
        return (
          <Card key={kind} title={SAFETY_KINDS[kind].label} subtitle={doc ? `Version ${doc.version}, updated ${when(doc.updated_at)}` : "Not written yet. Fill in the template or attach your own."} className="lg:col-span-3">
            {doc && (
              <div className="mb-5">
                <p className={`mb-2 flex items-center gap-1.5 text-sm font-semibold ${missing ? "text-amber-700" : "text-emerald-700"}`}>
                  {missing ? <CircleAlert className="h-4 w-4" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
                  {team.length === 0 ? "Nobody on this job yet." : missing ? `${missing} of ${team.length} still to sign this version` : "Everyone on the job has signed this version"}
                </p>
                <ul className="grid gap-1 text-sm sm:grid-cols-2">
                  {team.map((e) => {
                    const s = signed(e.id);
                    return <li key={e.id} className={s ? "text-slate-700" : "text-amber-700"}>{e.full_name}: {s ? `signed ${when(s.signed_at)}` : "not signed"}</li>;
                  })}
                </ul>
              </div>
            )}
            <details open={!doc}>
              <summary className="cursor-pointer text-sm font-semibold text-brand-600">{doc ? "Edit (everyone will need to sign again)" : `Write the ${SAFETY_KINDS[kind].label}`}</summary>
              <div className="mt-3"><SafetyDocForm jobId={jobId} kind={kind} title={doc?.title} sections={doc?.sections} documentId={doc?.document_id} docs={files} /></div>
            </details>
          </Card>
        );
      })}
    </>
  );
}

/** My jobs: read the RAMS and site induction for a job and sign them. */
export async function MySafety({ jobId, employeeId, name }: { jobId: string; employeeId: string | null; name: string }) {
  const { docs, signoffs } = await load(jobId);
  if (docs.length === 0) return <p className="text-sm text-slate-500">No RAMS or site induction for this job yet.</p>;
  return (
    <div className="space-y-5">
      {docs.map((doc) => {
        const mine = signoffs.find((s) => s.safety_doc_id === doc.id && s.version === doc.version && s.employee_id === employeeId);
        return (
          <div key={doc.id} className="space-y-3">
            <p className="font-semibold text-slate-900">{SAFETY_KINDS[doc.kind].label}: {doc.title}</p>
            <DocBody doc={doc} />
            {mine ? <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-700"><CheckCircle2 className="h-4 w-4" aria-hidden />You signed this on {when(mine.signed_at)}.</p>
              : employeeId ? <SignForm docId={doc.id} jobId={jobId} version={doc.version} name={name} />
              : <p className="text-sm text-amber-700">Your login isn&apos;t linked to an employee record, so you can&apos;t sign. Ask your manager.</p>}
          </div>
        );
      })}
    </div>
  );
}
