import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { IMPORTABLE, importFields } from "@/lib/importer";
import { RESOURCES, type Resource, type SectionKey } from "@/lib/resources";
import { getCurrentMember } from "@/lib/supabase/server";
import { ImportForm } from "./ImportForm";

const WHAT: Record<string, string> = {
  customers: "Names, contacts, phone numbers, emails and addresses.",
  employees: "Your team and subcontractors, with job titles and pay rates.",
  jobs: "Current and past jobs. Import customers first so jobs can link to them.",
  vehicles: "Registrations with MOT, insurance, tax and service dates.",
  machinery: "Plant on hire, with suppliers, rates and return dates.",
  renewals: "Insurance, inspections, licences and contracts with due dates.",
  finances: "Money in and out, e.g. a bank statement export.",
  expenses: "Receipts and spending: fuel, materials, tools, with who spent it and on which job.",
};

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ section?: string }> }) {
  const { section } = await searchParams;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const allowed = IMPORTABLE.filter((s) => role && (RESOURCES[s] as Resource).editRoles.includes(role));
  const chosen = allowed.find((s) => s === section) as SectionKey | undefined;

  if (!chosen) {
    return (
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Import your data</h1>
          <p className="mt-1 text-slate-600">Moving from spreadsheets, Sage, Xero, QuickBooks or another system? Bring your records across in a few minutes. Nothing is saved until you&apos;ve seen a preview.</p>
        </div>

        <ol className="grid gap-3 text-sm sm:grid-cols-3">
          {[
            ["1. Choose what to import", "Start with customers, then employees, then jobs, so everything links up."],
            ["2. Add your spreadsheet", "Upload an Excel (.xlsx) or CSV file, or copy and paste the cells straight from Excel or Google Sheets."],
            ["3. Check, then import", "We match your columns, show you the first rows and explain any problems in plain English."],
          ].map(([t, d]) => (
            <li key={t} className="rounded-xl border border-slate-200 bg-card p-4"><p className="font-semibold text-slate-900">{t}</p><p className="mt-1 text-slate-600">{d}</p></li>
          ))}
        </ol>

        <div>
          <h2 className="mb-2 font-semibold text-slate-900">Step 1 · What do you want to import?</h2>
          {allowed.length === 0 ? (
            <p className="text-sm text-slate-600">Your login can&apos;t import data. Ask the business owner or an admin.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {allowed.map((s) => (
                <Link key={s} href={`/import?section=${s}`} className="rounded-xl border border-slate-200 bg-card p-4 shadow-sm hover:border-brand-500">
                  <p className="font-semibold text-slate-900">{RESOURCES[s].title}</p>
                  <p className="mt-1 text-sm text-slate-600">{WHAT[s]}</p>
                </Link>
              ))}
            </div>
          )}
        </div>

        <details className="rounded-xl border border-slate-200 bg-card p-4 text-sm text-slate-700">
          <summary className="cursor-pointer font-semibold text-slate-900">Getting your data out of your old system</summary>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            <li><strong>Excel or Google Sheets:</strong> select your table (including the column names), copy, and paste it into the box on the next page. No saving needed.</li>
            <li><strong>Sage, Xero, QuickBooks and most accounts software:</strong> open your customer (or contact) list and look for <em>Export</em>, then choose Excel or CSV. Upload that file as it is: we recognise most column names.</li>
            <li><strong>Bank statements:</strong> most online banks let you download transactions as Excel or CSV. Import them under Finances. Minus amounts become money out.</li>
            <li><strong>Paper or notes:</strong> download our template, fill it in, and upload it.</li>
          </ul>
        </details>
      </div>
    );
  }

  const r = RESOURCES[chosen] as Resource;
  const fields = importFields(r);
  return (
    <div className="max-w-4xl space-y-5">
      <Link href="/import" className="inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:text-brand-500"><ArrowLeft className="h-4 w-4" aria-hidden /> Choose something else</Link>
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Import {r.title.toLowerCase()}</h1>
        <p className="mt-1 text-slate-600">{WHAT[chosen]}</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-card p-5 shadow-sm">
        <h2 className="font-semibold text-slate-900">Step 1 · Columns Worksbridge understands</h2>
        <p className="mt-1 text-sm text-slate-600">Your columns don&apos;t need to be in this order, and common other names work too (e.g. &ldquo;Mobile&rdquo; for Telephone). Dates like 31/01/2026 are fine. Extra columns are ignored.</p>
        <ul className="mt-3 flex flex-wrap gap-2 text-xs">
          {fields.map((f) => (
            <li key={f.name} className={`rounded-full px-2.5 py-1 ${f.required ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-700"}`}>
              {f.label}{f.required ? " (needed)" : ""}
            </li>
          ))}
        </ul>
        <a href={`/import/template/${chosen}`} className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50">
          <Download className="h-4 w-4" aria-hidden /> Download a ready-made template
        </a>
        {chosen === "employees" && <p className="mt-3 text-xs text-slate-500">Logins aren&apos;t imported. Give each person access from their employee page afterwards.</p>}
      </div>

      <ImportForm section={chosen} title={r.title} singular={r.singular} />
    </div>
  );
}
