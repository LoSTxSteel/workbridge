import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, BadgeCheck, CheckCircle2, PoundSterling } from "lucide-react";
import { DeleteButton, RecordForm } from "@/components/records/RecordForm";
import { display } from "@/components/records/display";
import { Card } from "@/components/ui";
import { getResource, selectFor } from "@/lib/resources";
import { loadRefOptions } from "@/lib/records";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { archiveRecord, deleteRecord, saveRecord } from "../actions";
import { CustomerExtras, EmployeeExtras, JobExtras, KitExtras } from "./extras";
import { PlantExtras } from "./plant";
import { PayPanel } from "../../pay/PayPanel";
import { UploadCertificateButton } from "./PlantUpload";
import { SubmitButton } from "@/components/SubmitButton";

import { completeJob, markJobPaid, reopenJob } from "./actions";

const JOB_TABS = [["details", "Details"], ["money", "Money"], ["valuations", "Valuations"], ["team", "Team & vehicles"], ["diary", "Site diary"], ["safety", "Safety"], ["documents", "Documents"]];

export default async function RecordPage({ params, searchParams }: { params: Promise<{ section: string; id: string }>; searchParams: Promise<{ tab?: string; upload?: string; year?: string }> }) {
  const { section, id } = await params;
  const askedTab = (await searchParams).tab ?? "";
  const uploadFailed = (await searchParams).upload === "failed";
  const payYear = Number((await searchParams).year);
  const tab = JOB_TABS.some(([t]) => t === askedTab) ? askedTab : "details";
  const r = getResource(section);
  const me = await getCurrentMember();
  if (!r || !isUuid(id) || !me?.member?.business) notFound();

  const supabase = await createClient();
  // Started now and used below, so both requests run together. Job tabs other than Details don't show the form.
  const options = section !== "jobs" || tab === "details" ? loadRefOptions(r) : Promise.resolve({});
  const { data } = await supabase.from(r.table).select(selectFor(r)).eq("id", id).maybeSingle();
  if (!data) notFound(); // missing, or belongs to another business
  const row = data as unknown as Record<string, unknown>;
  const role = me.member.role;
  const locked = section === "jobs" && row.status === "completed"; // the database enforces this too
  const canEdit = r.editRoles.includes(role) && !locked;
  const title = String(row[r.titleField] ?? r.singular);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {uploadFailed && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-600/20">
          The machine was saved, but a certificate didn&apos;t upload. Try again with the Upload buttons at the top: a PDF or photo, up to 4 MB.
        </p>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/${section}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← {r.title}</Link>
          <h1 className="mt-1 truncate text-2xl font-semibold text-slate-900">{title}</h1>
          {row.archived === true && <p className="text-sm font-medium text-amber-600">Archived</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
        {section === "plant" && canEdit && !row.archived && (
          <UploadCertificateButton kind="inspection" machines={[{ id, name: title }]} />
        )}
        {section === "jobs" && (role === "owner" || role === "admin") && (
          <Link
            href={`/finances/new?${new URLSearchParams({ job_id: id, ...(row.customer_id ? { customer_id: String(row.customer_id) } : {}), direction: "in", category: "Customer payment", status: "paid", description: `Payment for ${title}` })}`}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <PoundSterling className="h-4 w-4" aria-hidden />Add payment received
          </Link>
        )}
        {section === "jobs" && r.editRoles.includes(role) && (row.customer_paid_on ? (
          <span className="inline-flex items-center gap-2 rounded-md bg-mint px-3 py-2 text-sm font-semibold text-brand-600"><BadgeCheck className="h-4 w-4" aria-hidden />Customer paid</span>
        ) : (
          <form action={markJobPaid.bind(null, id)}>
            <SubmitButton className="inline-flex items-center gap-2 rounded-md border border-brand-600 px-3 py-2 text-sm font-semibold text-brand-600 hover:bg-mint">
              <BadgeCheck className="h-4 w-4" aria-hidden />Mark customer paid
            </SubmitButton>
          </form>
        ))}
        {section === "jobs" && r.editRoles.includes(role) && (locked ? (
          <>
            <span className="inline-flex items-center gap-2 rounded-md bg-mint px-3 py-2 text-sm font-semibold text-brand-600"><CheckCircle2 className="h-4 w-4" aria-hidden />Completed</span>
            {role === "owner" && (
              <form action={reopenJob.bind(null, id)}>
                <SubmitButton className="rounded-md px-3 py-2 text-sm font-medium text-slate-600 underline hover:text-slate-900">Reopen</SubmitButton>
              </form>
            )}
          </>
        ) : (
          <form action={completeJob.bind(null, id)}>
            <SubmitButton className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-3 py-2 text-sm font-semibold text-white hover:bg-brand-500">
              <CheckCircle2 className="h-4 w-4" aria-hidden />Mark as completed
            </SubmitButton>
          </form>
        ))}
        {r.editRoles.includes(role) && r.archivable && (
          <form action={archiveRecord.bind(null, section, id, row.archived !== true)}>
            <SubmitButton className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {row.archived === true ? <ArchiveRestore className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
              {row.archived === true ? "Restore" : "Archive"}
            </SubmitButton>
          </form>
        )}
        </div>
      </div>

      {section === "jobs" && (
        <nav aria-label="Job sections" className="flex gap-1 overflow-x-auto rounded-full bg-slate-100 p-1">
          {JOB_TABS.filter(([t]) => t !== "valuations" || role === "owner" || role === "admin").map(([t, label]) => (
            <Link key={t} href={`/jobs/${id}${t === "details" ? "" : `?tab=${t}`}`} aria-current={t === tab ? "page" : undefined}
              className={`whitespace-nowrap rounded-md px-4 py-2 text-sm font-medium ${t === tab ? "bg-slate-900 text-card" : "text-slate-600 hover:text-slate-900"}`}>{label}</Link>
          ))}
        </nav>
      )}
      {section === "jobs" && <JobExtras job={row} role={role} tab={tab} />}
      {section === "customers" && <CustomerExtras customerId={id} role={role} />}
      {section === "employees" && <EmployeeExtras employee={row} role={role} />}
      {section === "employees" && role !== "employee" && (
        <PayPanel employeeId={id} isStaff year={Number.isInteger(payYear) && payYear > 2000 ? payYear : undefined} basePath={`/employees/${id}`} />
      )}
      {section === "kit" && <KitExtras kit={row} role={role} />}
      {section === "kit" && <PlantExtras kitId={String(row.id)} role={role} />}
      {section === "plant" && <PlantExtras plantId={id} role={role} />}

      {(section !== "jobs" || tab === "details") && <>
      <Card title={canEdit ? `Edit ${r.singular}` : "Details"}>
        {canEdit ? (
          <RecordForm fields={r.fields} values={row} refOptions={await options} action={saveRecord.bind(null, section, id)} submitLabel="Save changes" />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2">
            {r.fields.filter((f) => !f.formHidden).map((f) => (
              <div key={f.name}>
                <dt className="text-xs font-medium text-slate-500">{f.label.replace(" (£)", "")}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm text-slate-900">{display(f, row)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      {canEdit && <DeleteButton action={deleteRecord.bind(null, section, id)} what={r.singular} />}
      </>}
    </div>
  );
}
