"use client";
import { useActionState, useRef, useState } from "react";
import { FileUp, X } from "lucide-react";
import { uploadCertificateFor, uploadKitCertificate, uploadPlantCertificate } from "./plantActions";

type State = { error?: string; ok?: string } | undefined;
export type CertKind = "test" | "inspection";
export const KIND_LABEL: Record<CertKind, string> = { test: "test certificate", inspection: "inspection certificate" };

/** On a machine's or kit item's page (plantId / kitId), or on the Owned plant list (machines: pick which one first).
 *  One button: pick the file and it uploads straight away, named after the file. */
export function UploadPlantCertificate({ plantId, kitId, machines, kind = "inspection" }: { plantId?: string; kitId?: string; machines?: { id: string; name: string }[]; kind?: CertKind }) {
  const [state, action, pending] = useActionState<State, FormData>(kitId ? uploadKitCertificate.bind(null, kitId) : plantId ? uploadPlantCertificate.bind(null, plantId) : uploadCertificateFor, undefined);
  const file = useRef<HTMLInputElement>(null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      {machines && (
        <label className="block text-sm font-medium text-slate-700">
          Machine
          <select name="plant_id" required defaultValue={machines.length === 1 ? machines[0].id : ""} className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900">
            <option value="">Choose a machine</option>
            {machines.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
      )}
      <input ref={file} type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.heic,.webp" className="sr-only" tabIndex={-1} aria-label={`Upload ${KIND_LABEL[kind]}`}
        onChange={(e) => { if (e.target.files?.length) e.currentTarget.form?.requestSubmit(); }} />
      <button type="button" disabled={pending} onClick={() => { const f = file.current?.form; if (f && !f.checkValidity()) f.reportValidity(); else file.current?.click(); }}
        className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">
        <FileUp className="h-4 w-4" aria-hidden />{pending ? "Uploading…" : "Upload certificate"}
      </button>
      <p className="text-xs text-slate-500">PDF or photo, up to 4 MB.</p>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}

/** "Upload inspection certificate" button on the Owned plant list and on each machine. */
export function UploadCertificateButton({ machines, kind }: { machines: { id: string; name: string }[]; kind: CertKind }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-full border border-brand-600 bg-card px-4 py-2.5 text-sm font-semibold text-brand-600 hover:bg-mint">
        <FileUp className="h-4 w-4" aria-hidden /> Upload {KIND_LABEL[kind]}
      </button>
      {open && (
        <div role="dialog" aria-modal="true" aria-label={`Upload ${KIND_LABEL[kind]}`} className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-20">
          <div className="relative w-full max-w-md rounded-xl bg-card p-5 shadow-xl">
            <button onClick={() => setOpen(false)} aria-label="Close" className="absolute right-3 top-3 rounded-full p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
            <h2 className="mb-4 text-lg font-semibold text-slate-900">Upload {kind === "inspection" ? "an" : "a"} {KIND_LABEL[kind]}</h2>
            {machines.length ? (
              <UploadPlantCertificate machines={machines} kind={kind} />
            ) : (
              <p className="text-sm text-slate-600">
                Add a machine first, then upload its certificate. <a href="/plant/new" className="font-semibold text-brand-600 underline">Add a machine</a>
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
