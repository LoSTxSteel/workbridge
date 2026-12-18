"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CheckCircle2, FileUp, TriangleAlert } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { previewImport, runImport, type ImportState } from "./actions";
import { readXlsx, rowsToTsv } from "@/lib/xlsxRead";

const inflateInBrowser = async (data: Uint8Array) =>
  new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());

const box = "rounded-xl border border-slate-200 bg-card p-5 shadow-sm";

export function ImportForm({ section, title, singular, supportFor }: { section: string; title: string; singular: string; supportFor?: string }) {
  // supportFor: Worksbridge support importing into that firm (the server re-checks the firm has let support in).
  const supportField = supportFor ? <input type="hidden" name="support_business" value={supportFor} /> : null;
  const [text, setText] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileError, setFileError] = useState("");
  const [checked, check] = useActionState<ImportState, FormData>(previewImport.bind(null, section), undefined);
  const [saved, save] = useActionState<ImportState, FormData>(runImport.bind(null, section), undefined);
  const p = checked?.preview;

  function onFile(file: File | undefined) {
    setFileError("");
    if (!file) return;
    if (/\.(xls|numbers|ods)$/i.test(file.name)) {
      setFileError("That's an older spreadsheet format. In Excel choose File → Save As → \"Excel Workbook (.xlsx)\" and pick the new file. Or just copy the cells and paste them below.");
      return;
    }
    if (file.size > 3_000_000) return setFileError("That file is over 3 MB. Please split it into smaller files.");
    if (/\.xlsx$/i.test(file.name)) {
      // Excel: read the first sheet here in the browser and turn it into the same rows as a paste.
      file.arrayBuffer()
        .then((b) => readXlsx(new Uint8Array(b), inflateInBrowser))
        .then((rows) => { setText(rowsToTsv(rows)); setFileName(file.name); })
        .catch(() => setFileError("We couldn't read that Excel file. Try saving it again, or copy the cells and paste them below."));
      return;
    }
    file.text().then((t) => { setText(t); setFileName(file.name); });
  }

  if (saved?.done) {
    return (
      <div className={`${box} text-center`}>
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" aria-hidden />
        <p className="mt-2 text-lg font-semibold text-slate-900">{saved.done.added} {saved.done.added === 1 ? singular : `${singular}s`} imported</p>
        {saved.done.skipped > 0 && <p className="text-sm text-slate-500">{saved.done.skipped} rows were skipped (problems or already in Worksbridge).</p>}
        <div className="mt-4 flex justify-center gap-3">
          <Link href={supportFor ? `/support/${supportFor}` : `/${section}`} className="rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">{supportFor ? "Back to the firm" : `View ${title.toLowerCase()}`}</Link>
          <Link href={supportFor ? `/support/${supportFor}/import` : "/import"} className="rounded-full border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Import something else</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <form action={check} className={`${box} space-y-4`}>
        {supportField}
        <h2 className="font-semibold text-slate-900">Step 2 · Add your spreadsheet</h2>
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed border-slate-300 p-6 text-center hover:border-brand-500">
          <FileUp className="h-7 w-7 text-slate-400" aria-hidden />
          <span className="text-sm font-medium text-slate-900">{fileName ? `Chosen: ${fileName}` : "Choose an Excel or CSV file"}</span>
          <span className="text-xs text-slate-500">or copy the cells in Excel / Google Sheets (including the column names) and paste them below</span>
          <input type="file" accept=".csv,.txt,.tsv,.xlsx,.xls" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        {fileError && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{fileError}</p>}
        <label className="block text-sm font-medium text-slate-700">
          Or paste here
          <textarea
            name="data"
            value={text}
            onChange={(e) => { setText(e.target.value); setFileName(""); }}
            rows={6}
            placeholder={"Company name\tContact name\tTelephone\nAcme Groundworks\tJo Smith\t07700 900123"}
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2.5 font-mono text-xs text-slate-900"
          />
        </label>
        <div className="flex items-center gap-3">
          <SubmitButton disabled={!text.trim()} className="rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">Check my data</SubmitButton>
          <span className="text-xs text-slate-500">Nothing is saved yet. We show you what will happen first.</span>
        </div>
        {checked?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{checked.error}</p>}
      </form>

      {p && (
        <form action={save} className={`${box} space-y-4`}>
          {supportField}
          <input type="hidden" name="data" value={text} />
          <h2 className="font-semibold text-slate-900">Step 3 · Check and import</h2>

          {p.missingRequired.length > 0 ? (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              We couldn&apos;t find a column for: <strong>{p.missingRequired.join(", ")}</strong>. Rename that column in your spreadsheet to match (the template shows the names), then check again.
            </p>
          ) : (
            <p className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden /> {p.ready} {p.ready === 1 ? "row is" : "rows are"} ready to import
            </p>
          )}

          <div>
            <h3 className="text-sm font-semibold text-slate-700">How we read your columns</h3>
            <ul className="mt-1 grid gap-1 text-sm text-slate-600 sm:grid-cols-2">
              {p.matched.map((m) => <li key={m.field}>&ldquo;{m.column}&rdquo; → <strong className="text-slate-900">{m.field}</strong></li>)}
            </ul>
            {p.ignored.length > 0 && <p className="mt-1 text-xs text-slate-500">Not used: {p.ignored.join(", ")}. Rename a column to match a Worksbridge name if you want it included.</p>}
          </div>

          {p.sample.length > 0 && (
            <div className="overflow-x-auto">
              <h3 className="mb-1 text-sm font-semibold text-slate-700">First {p.sample.length} rows</h3>
              <table className="min-w-full text-left text-xs">
                <thead><tr>{Object.keys(p.sample[0]).map((k) => <th key={k} className="border-b border-slate-200 px-2 py-1 font-semibold text-slate-600">{k}</th>)}</tr></thead>
                <tbody>{p.sample.map((row, i) => <tr key={i}>{Object.values(row).map((v, j) => <td key={j} className="border-b border-slate-100 px-2 py-1 text-slate-900">{v}</td>)}</tr>)}</tbody>
              </table>
            </div>
          )}

          {(p.bad.length > 0 || p.duplicates.length > 0) && (
            <details className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900" open={p.bad.length > 0}>
              <summary className="flex cursor-pointer items-center gap-2 font-medium">
                <TriangleAlert className="h-4 w-4" aria-hidden />
                {p.bad.length > 0 && `${p.bad.length}${p.bad.length === 50 ? "+" : ""} rows have a problem`}
                {p.bad.length > 0 && p.duplicates.length > 0 && " · "}
                {p.duplicates.length > 0 && `${p.duplicates.length}${p.duplicates.length === 50 ? "+" : ""} already in Worksbridge`}
                <span className="font-normal">(these will be skipped)</span>
              </summary>
              <ul className="mt-2 space-y-1">
                {p.bad.map((b) => <li key={`b${b.line}`}><strong>Row {b.line}:</strong> {b.error}</li>)}
                {p.duplicates.map((d) => <li key={`d${d.line}`}><strong>Row {d.line}:</strong> &ldquo;{d.title}&rdquo; is already in Worksbridge (or appears twice in the file).</li>)}
              </ul>
              <p className="mt-2 text-xs">You can import the good rows now, fix the others in your spreadsheet, and import the same file again. Rows already added are skipped automatically.</p>
            </details>
          )}

          {p.ready > 0 && p.missingRequired.length === 0 && (
            <SubmitButton className="rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500">
              Import {p.ready} {p.ready === 1 ? singular : `${singular}s`}
            </SubmitButton>
          )}
          {saved?.error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{saved.error}</p>}
        </form>
      )}
    </div>
  );
}
