"use client";

import { useActionState, useState } from "react";
import { FileUp } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { importPay, type PayImportState } from "../pay/actions";
import { readXlsx, rowsToTsv } from "@/lib/xlsxRead";

const inflateInBrowser = async (data: Uint8Array) =>
  new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());

/** Upload or paste a payroll summary from the old system. */
export function PayImport() {
  const [text, setText] = useState("");
  const [fileError, setFileError] = useState("");
  const [state, action] = useActionState<PayImportState, FormData>(importPay, undefined);

  function onFile(file: File | undefined) {
    setFileError("");
    if (!file) return;
    if (file.size > 3_000_000) return setFileError("That file is over 3 MB. Split it into smaller files.");
    if (/\.xlsx$/i.test(file.name)) {
      file.arrayBuffer().then((b) => readXlsx(new Uint8Array(b), inflateInBrowser)).then((rows) => setText(rowsToTsv(rows)))
        .catch(() => setFileError("We couldn't read that Excel file. Save it again as .xlsx or CSV, or copy the cells and paste them below."));
    } else if (/\.(csv|txt|tsv)$/i.test(file.name)) file.text().then(setText);
    else setFileError("Use an Excel (.xlsx) or CSV file. PDF payslips can't be read yet: export a payroll summary from your old payroll software instead.");
  }

  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-slate-600">
        In your old payroll software (Sage, BrightPay, Xero, QuickBooks and others), export a <strong>payroll summary</strong> or <strong>payments history</strong> as Excel or CSV, one row per payment.
        We need the employee&apos;s name, the pay date and gross pay. Tax, NI, pension, other deductions and pay period are read too if they&apos;re there.
      </p>
      <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
        <FileUp className="h-4 w-4" aria-hidden />Choose Excel or CSV file
        <input type="file" accept=".xlsx,.csv,.txt,.tsv" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
      </label>
      {fileError && <p role="alert" className="text-sm text-red-700">{fileError}</p>}
      <textarea name="text" value={text} onChange={(e) => setText(e.target.value)} rows={5} placeholder={"Or paste from Excel, e.g.\nEmployee\tPay date\tGross\tTax\tNI\tPension\nDan Hughes\t28/11/2026\t2000\t250\t120\t60"} className="block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 font-mono text-xs text-slate-900" />
      {state?.errors && <ul role="alert" className="list-disc space-y-1 rounded-lg bg-red-50 py-2 pl-8 pr-3 text-sm text-red-700">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      {state?.ok && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.ok}</p>}
      <SubmitButton className="rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-500">Import payments</SubmitButton>
      <p className="text-xs text-slate-500">Nothing is saved unless every row can be read. Payments already here (same person, date and gross) are skipped, so it&apos;s safe to run twice.</p>
    </form>
  );
}
