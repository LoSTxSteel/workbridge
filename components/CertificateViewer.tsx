"use client";
import { useActionState, useEffect, useState } from "react";
import { Download, FileText, Mail, Share2, X } from "lucide-react";
import { SubmitButton } from "./SubmitButton";

export type Cert = { id: string; name: string; size_bytes: number; content_type: string | null; expires_on: string | null; added: string; expiry: string | null; overdue: boolean };
type State = { error?: string; ok?: string } | undefined;

/** Certificates as a list; clicking one opens it full size with Download, Share (phones) and Email. */
export function CertificateViewer({ certs, canEdit, removeAction, emailAction }: {
  certs: Cert[];
  canEdit: boolean;
  removeAction: (certId: string) => Promise<void>;
  emailAction: (certId: string, state: State, fd: FormData) => Promise<State>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [startEmail, setStartEmail] = useState(false);
  const open = certs.find((c) => c.id === openId) ?? null;

  if (certs.length === 0) return <p className="text-sm text-slate-500">No certificates yet.</p>;
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {certs.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <button onClick={() => { setStartEmail(false); setOpenId(c.id); }} className="flex min-w-0 items-center gap-3 text-left">
              <FileText className="h-5 w-5 shrink-0 text-slate-400" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate font-medium text-brand-600 hover:text-brand-500">{c.name}</span>
                <span className={`text-xs ${c.overdue ? "font-semibold text-red-600" : "text-slate-500"}`}>
                  {c.expiry ? `${c.overdue ? "Expired" : "Expires"} ${c.expiry} · ` : ""}added {c.added}
                </span>
              </span>
            </button>
            {canEdit && (
              <span className="flex shrink-0 items-center gap-1">
              <button onClick={() => { setStartEmail(true); setOpenId(c.id); }} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-mint"><Mail className="h-4 w-4" aria-hidden />Email</button>
              <form action={removeAction.bind(null, c.id)}>
                <SubmitButton aria-label={`Remove ${c.name}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
              </form>
              </span>
            )}
          </li>
        ))}
      </ul>
      {open && <Viewer key={`${open.id}-${startEmail}`} cert={open} canEdit={canEdit} startEmail={startEmail} emailAction={emailAction} onClose={() => setOpenId(null)} />}
    </>
  );
}

function Viewer({ cert, canEdit, startEmail, emailAction, onClose }: { cert: Cert; canEdit: boolean; startEmail: boolean; emailAction: (certId: string, state: State, fd: FormData) => Promise<State>; onClose: () => void }) {
  const [emailing, setEmailing] = useState(startEmail);
  const [state, send] = useActionState<State, FormData>(emailAction.bind(null, cert.id), undefined);
  const [canShare, setCanShare] = useState(false);
  const src = `/plant-certificates/${cert.id}`;
  const isPdf = cert.content_type === "application/pdf" || cert.name.toLowerCase().endsWith(".pdf");
  const isImage = (cert.content_type ?? "").startsWith("image/") && !cert.name.toLowerCase().endsWith(".heic");

  useEffect(() => {
    setCanShare(typeof navigator !== "undefined" && "canShare" in navigator);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  // Phones: hand the file to the share sheet (Mail, WhatsApp, Files…).
  const share = async () => {
    try {
      const blob = await (await fetch(src)).blob();
      const ext = isPdf ? ".pdf" : isImage ? `.${(cert.content_type ?? "image/jpeg").split("/")[1]}` : "";
      const file = new File([blob], cert.name.toLowerCase().endsWith(ext) ? cert.name : cert.name + ext, { type: blob.type || cert.content_type || "application/octet-stream" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: cert.name });
      else window.location.href = `${src}?download=1`;
    } catch {
      /* closed the share sheet */
    }
  };

  const btn = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold";
  return (
    <div role="dialog" aria-modal="true" aria-label={cert.name} className="fixed inset-0 z-50 flex flex-col bg-black/80 p-2 sm:p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2 rounded-t-xl bg-card px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">{cert.name}</p>
        <a href={`${src}?download=1`} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}><Download className="h-4 w-4" aria-hidden />Download</a>
        {canShare && <button onClick={share} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200 lg:hidden`}><Share2 className="h-4 w-4" aria-hidden />Share</button>}
        {canEdit && <button onClick={() => setEmailing((v) => !v)} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}><Mail className="h-4 w-4" aria-hidden />Email</button>}
        <button onClick={onClose} aria-label="Close" autoFocus className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
      </div>
      {emailing && (
        <form action={send} className="mx-auto flex w-full max-w-5xl flex-wrap items-end gap-3 border-t border-slate-200 bg-card px-4 py-3">
          <label className="min-w-[220px] flex-1 text-sm font-medium text-slate-700">
            Send to
            <input name="to" type="email" required placeholder="site.manager@contractor.co.uk" className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900" />
          </label>
          <label className="min-w-[220px] flex-[2] text-sm font-medium text-slate-700">
            Message (optional)
            <input name="message" maxLength={1000} placeholder="Here's the LOLER certificate for the telehandler on your site." className="mt-1 block w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900" />
          </label>
          <SubmitButton className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}>Send</SubmitButton>
          {state?.error && <p role="alert" className="w-full text-sm text-red-600">{state.error}</p>}
          {state?.ok && <p role="status" className="w-full text-sm text-emerald-700">{state.ok}</p>}
        </form>
      )}
      <div className="mx-auto w-full max-w-5xl flex-1 overflow-auto rounded-b-xl bg-slate-100">
        {isPdf ? (
          <iframe src={src} title={cert.name} className="h-full min-h-[70vh] w-full" />
        ) : isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={cert.name} className="mx-auto max-h-full max-w-full object-contain" />
        ) : (
          <p className="p-8 text-center text-sm text-slate-600">This file can&apos;t be shown here. Use Download to open it.</p>
        )}
      </div>
    </div>
  );
}
