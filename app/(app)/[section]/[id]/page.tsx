import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore } from "lucide-react";
import { DeleteButton, RecordForm } from "@/components/records/RecordForm";
import { display } from "@/components/records/display";
import { Card } from "@/components/ui";
import { getResource, selectFor } from "@/lib/resources";
import { loadRefOptions } from "@/lib/records";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { archiveRecord, deleteRecord, saveRecord } from "../actions";
import { CustomerExtras, EmployeeExtras, JobExtras, KitExtras } from "./extras";
import { SubmitButton } from "@/components/SubmitButton";

export default async function RecordPage({ params }: { params: Promise<{ section: string; id: string }> }) {
  const { section, id } = await params;
  const r = getResource(section);
  const me = await getCurrentMember();
  if (!r || !isUuid(id) || !me?.member?.business) notFound();

  const supabase = await createClient();
  const options = loadRefOptions(r); // started now, used below, so both requests run together
  const { data } = await supabase.from(r.table).select(selectFor(r)).eq("id", id).maybeSingle();
  if (!data) notFound(); // missing, or belongs to another business
  const row = data as unknown as Record<string, unknown>;
  const role = me.member.role;
  const canEdit = r.editRoles.includes(role);
  const title = String(row[r.titleField] ?? r.singular);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/${section}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← {r.title}</Link>
          <h1 className="mt-1 truncate text-2xl font-semibold text-slate-900">{title}</h1>
          {row.archived === true && <p className="text-sm font-medium text-amber-600">Archived</p>}
        </div>
        {canEdit && r.archivable && (
          <form action={archiveRecord.bind(null, section, id, row.archived !== true)}>
            <SubmitButton className="inline-flex items-center gap-2 rounded-full border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
              {row.archived === true ? <ArchiveRestore className="h-4 w-4" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
              {row.archived === true ? "Restore" : "Archive"}
            </SubmitButton>
          </form>
        )}
      </div>

      {section === "jobs" && <JobExtras job={row} role={role} />}
      {section === "customers" && <CustomerExtras customerId={id} role={role} />}
      {section === "employees" && <EmployeeExtras employee={row} role={role} />}
      {section === "kit" && <KitExtras kit={row} role={role} />}

      <Card title={canEdit ? `Edit ${r.singular}` : "Details"}>
        {canEdit ? (
          <RecordForm fields={r.fields} values={row} refOptions={await options} action={saveRecord.bind(null, section, id)} submitLabel="Save changes" />
        ) : (
          <dl className="grid gap-4 sm:grid-cols-2">
            {r.fields.map((f) => (
              <div key={f.name}>
                <dt className="text-xs font-medium text-slate-500">{f.label.replace(" (£)", "")}</dt>
                <dd className="mt-1 whitespace-pre-line text-sm text-slate-900">{display(f, row)}</dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      {canEdit && <DeleteButton action={deleteRecord.bind(null, section, id)} what={r.singular} />}
    </div>
  );
}
