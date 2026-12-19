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

/** Add machine or kit item: upload its certificate straight away (a scanned certificate is put here too). */
function PlantCertFields() {
  return (
    <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
      Inspection certificate (optional)
      <input type="file" name="cert_inspection" accept=".pdf,.jpg,.jpeg,.png,.heic,.webp" className={fileInput} />
      <span className="mt-1 block text-xs font-normal text-slate-500">PDF or photo, up to 4 MB. You can add more later on its page.</span>
    </label>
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
