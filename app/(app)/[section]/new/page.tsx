import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordForm } from "@/components/records/RecordForm";
import { getResource } from "@/lib/resources";
import { loadRefOptions } from "@/lib/records";
import { getCurrentMember } from "@/lib/supabase/server";
import { saveRecord } from "../actions";
import { ScanDocument, type ScanKind } from "@/components/ScanDocument";

// Add forms that can be filled in (and saved) from a scanned document.
const SCAN: Record<string, ScanKind | undefined> = { expenses: "receipt", machinery: "hire", kit: "kit" };
import { isoDay } from "@/lib/calendar";

const DEFAULTS: Record<string, Record<string, string>> = {
  jobs: { status: "planned" },
  employees: { employment_status: "employed" },
  machinery: { rate_period: "day" },
  finances: { direction: "out", status: "paid" },
  renewals: { category: "Business insurance" },
  expenses: { status: "approved", paid_with: "company" },
  "received-invoices": { status: "unpaid", category: "Materials" },
  kit: { kind: "Harness", inspect_every_months: "6", status: "in_use" },
};

const fileInput = "mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600";
const dateInput = "mt-1 block rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900";

/** Add machine or kit item: upload its certificate straight away (a scanned certificate is put here too). */
function PlantCertFields() {
  return (
    <fieldset className="grid gap-4 rounded-xl border border-slate-200 p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold text-slate-900">Inspection certificate (optional)</legend>
      {([["inspection", "Inspection certificate", "e.g. LOLER thorough examination report"]] as const).map(([kind, label, hint]) => (
        <div key={kind} className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Certificate name
            <input name={`cert_${kind}_title`} maxLength={200} placeholder="e.g. LOLER thorough examination Dec 2026" className={dateInput + " w-full"} />
            <span className="mt-1 block text-xs font-normal text-slate-500">Leave blank to use the file name.</span>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {label}
            <input type="file" name={`cert_${kind}`} accept=".pdf,.jpg,.jpeg,.png,.heic,.webp" className={fileInput} />
            <span className="mt-1 block text-xs font-normal text-slate-500">{hint}. PDF or photo.</span>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            {label} expires on
            <input type="date" name={`cert_${kind}_expires`} className={dateInput} />
            <span className="mt-1 block text-xs font-normal text-slate-500">You&apos;ll get a reminder before it runs out.</span>
          </label>
        </div>
      ))}
      <p className="text-xs text-slate-500 sm:col-span-2">Up to 4 MB. You can add more later on its page.</p>
    </fieldset>
  );
}

export default async function NewRecordPage({ params, searchParams }: { params: Promise<{ section: string }>; searchParams: Promise<Record<string, string>> }) {
  const { section } = await params;
  const r = getResource(section);
  const me = await getCurrentMember();
  if (!r || !me?.member || !r.editRoles.includes(me.member.role)) notFound();

  const today = new Date();
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  // Links like /jobs/new?customer_id=... pre-fill the form (only known fields; the save still checks everything).
  const prefill = Object.fromEntries(Object.entries(await searchParams).filter(([k, v]) => typeof v === "string" && v.length <= 200 && r.fields.some((f) => f.name === k)));
  const values = { ...DEFAULTS[section], ...(["finances", "machinery", "expenses"].includes(section) ? { date: iso, start_date: iso } : section === "received-invoices" ? { invoice_date: iso } : {}), ...prefill };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href={`/${section}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← {r.title}</Link>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">New {r.singular}</h1>
      </div>
      <div className="rounded-xl border border-slate-200 bg-card p-5 shadow-sm sm:p-6">
        <RecordForm fields={r.fields} values={values} refOptions={await loadRefOptions(r)} action={saveRecord.bind(null, section, null)} submitLabel={`Save ${r.singular}`} extra={section === "plant" || section === "kit" ? <PlantCertFields /> : undefined} top={SCAN[section] ? <ScanDocument kind={SCAN[section]!} today={isoDay(new Date())} /> : undefined} />
      </div>
    </div>
  );
}
