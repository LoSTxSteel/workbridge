import { RecordForm } from "@/components/records/RecordForm";
import { ScanDocument, type ScanKind } from "@/components/ScanDocument";
import { isoDay } from "@/lib/calendar";
import { loadRefOptions } from "@/lib/records";
import type { Resource } from "@/lib/resources";
import { saveRecord } from "../actions";

// Add forms that can be filled in (and saved) from a scanned document.
export const SCAN: Record<string, ScanKind | undefined> = { expenses: "receipt", machinery: "hire", kit: "kit" };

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

const fileInput = "mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700";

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

/** The Add form for a section: the same on the Add page and in the list page's "Scan or upload" dialog. */
export async function AddForm({ section, r, prefill = {} }: { section: string; r: Resource; prefill?: Record<string, string> }) {
  const iso = isoDay(new Date());
  const values = { ...DEFAULTS[section], ...(["finances", "machinery", "expenses"].includes(section) ? { date: iso, start_date: iso } : section === "received-invoices" ? { invoice_date: iso } : {}), ...prefill };
  const scan = SCAN[section];
  return (
    <RecordForm fields={r.fields} values={values} refOptions={await loadRefOptions(r)} action={saveRecord.bind(null, section, null)} submitLabel={`Save ${r.singular}`}
      extra={section === "plant" || section === "kit" ? <PlantCertFields /> : undefined} top={scan ? <ScanDocument kind={scan} today={iso} /> : undefined} />
  );
}
