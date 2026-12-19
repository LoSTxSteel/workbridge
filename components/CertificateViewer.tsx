"use client";
import { useEffect, useState } from "react";
import { Download, FileText, Mail, X } from "lucide-react";
import { SubmitButton } from "./SubmitButton";

export type Cert = { id: string; name: string; size_bytes: number; content_type: string | null; expires_on: string | null; added: string; expiry: string | null; overdue: boolean };

/** Certificates as a list; clicking one opens it full size with Download, Share (phones) and Email. */
export function CertificateViewer({ certs, canEdit, removeAction, mailAction }: {
  certs: Cert[];
  canEdit: boolean;
  removeAction: (certId: string) => Promise<void>;
  mailAction: (certId: string) => Promise<{ href: string } | { error: string }>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [mailError, setMailError] = useState("");
  const email = (c: Cert) => emailCert(c, mailAction, setMailError);
  const open = certs.find((c) => c.id === openId) ?? null;

  if (certs.length === 0) return <p className="text-sm text-slate-500">No certificates yet.</p>;
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {certs.map((c) => (
          <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <button onClick={() => setOpenId(c.id)} className="flex min-w-0 items-center gap-3 text-left">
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
              <button onClick={() => email(c)} className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold text-brand-600 hover:bg-mint"><Mail className="h-4 w-4" aria-hidden />Email</button>
              <form action={removeAction.bind(null, c.id)}>
                <SubmitButton aria-label={`Remove ${c.name}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
              </form>
              </span>
            )}
          </li>
        ))}
      </ul>
      {mailError && <p role="alert" className="mt-2 text-sm text-red-600">{mailError}</p>}
      {open && <Viewer cert={open} canEdit={canEdit} onEmail={() => email(open)} onClose={() => setOpenId(null)} />}
    </>
  );
}

/** One button that opens the latest certificate full size, with Download and Email. Used on list rows. */
export function CertificateButton({ cert, canEmail, mailAction }: { cert: Cert; canEmail: boolean; mailAction: (certId: string) => Promise<{ href: string } | { error: string }> }) {
  const [open, setOpen] = useState(false);
  const [mailError, setMailError] = useState("");
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${cert.overdue ? "border-red-200 text-red-700 hover:bg-red-50" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>
        <FileText className="h-3.5 w-3.5" aria-hidden />{cert.overdue ? "Certificate expired" : "View certificate"}
      </button>
      {mailError && <span role="alert" className="ml-2 text-xs text-red-600">{mailError}</span>}
      {open && <Viewer cert={cert} canEdit={canEmail} onEmail={() => emailCert(cert, mailAction, setMailError)} onClose={() => setOpen(false)} />}
    </>
  );
}

function Viewer({ cert, canEdit, onEmail, onClose }: { cert: Cert; canEdit: boolean; onEmail: () => void; onClose: () => void }) {
  const src = `/plant-certificates/${cert.id}`;
  const isPdf = cert.content_type === "application/pdf" || cert.name.toLowerCase().endsWith(".pdf");
  const isImage = (cert.content_type ?? "").startsWith("image/") && !cert.name.toLowerCase().endsWith(".heic");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const btn = "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold";
  return (
    <div role="dialog" aria-modal="true" aria-label={cert.name} className="fixed inset-0 z-50 flex flex-col bg-black/80 p-2 sm:p-6">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center gap-2 rounded-t-xl bg-card px-4 py-3">
        <p className="min-w-0 flex-1 truncate font-semibold text-slate-900">{cert.name}</p>
        <a href={`${src}?download=1`} className={`${btn} bg-slate-100 text-slate-800 hover:bg-slate-200`}><Download className="h-4 w-4" aria-hidden />Download</a>
        {canEdit && <button onClick={onEmail} className={`${btn} bg-brand-600 text-white hover:bg-brand-500`}><Mail className="h-4 w-4" aria-hidden />Email</button>}
        <button onClick={onClose} aria-label="Close" autoFocus className="rounded-full p-2 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
      </div>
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

const fileName = (c: Cert) => {
  const ext = c.content_type === "application/pdf" ? ".pdf" : (c.content_type ?? "").startsWith("image/") ? `.${c.content_type!.split("/")[1]}` : "";
  return c.name.toLowerCase().endsWith(ext) ? c.name : c.name + ext;
};

/** Email button. Phones: the share sheet with the file attached (pick Mail). Computers: the mail app with a 7-day download link. */
async function emailCert(c: Cert, mailAction: (certId: string) => Promise<{ href: string } | { error: string }>, setError: (e: string) => void) {
  setError("");
  if (window.matchMedia("(pointer: coarse)").matches && "canShare" in navigator) {
    try {
      const blob = await (await fetch(`/plant-certificates/${c.id}`)).blob();
      const file = new File([blob], fileName(c), { type: blob.type || c.content_type || "application/octet-stream" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: c.name });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return; // closed the share sheet
    }
  }
  const r = await mailAction(c.id);
  if ("error" in r) setError(r.error);
  else window.location.href = r.href;
}
