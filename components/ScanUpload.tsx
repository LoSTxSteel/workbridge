"use client";

import { useRef } from "react";
import { ScanLine, X } from "lucide-react";

/** "Scan or upload" on a list page: opens the Add form (with its scanner) in a dialog. Computers are asked for the file straight away;
 *  phones first choose between Take photo and Upload.
 *  The scanner then fills the form and saves it, landing on the new record. */
export function ScanUpload({ thing, title, children }: { thing: string; title: string; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const open = () => {
    dialog.current?.showModal();
    if (matchMedia("(pointer: coarse)").matches) return;
    // Still inside the click, so the browser allows opening the file picker.
    dialog.current?.querySelector<HTMLInputElement>('input[type=file][accept*="pdf"]')?.click();
  };
  return (
    <>
      <button type="button" onClick={open} className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-card px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
        <ScanLine className="h-4 w-4" aria-hidden /><span><span className="phone-only">Scan or upload</span><span className="desktop-only">Upload</span> {thing}</span>
      </button>
      <dialog ref={dialog} aria-label={title} className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-lg bg-card p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/40">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X className="h-5 w-5" /></button>
        </div>
        <div className="max-h-[75vh] overflow-y-auto p-5">{children}</div>
      </dialog>
    </>
  );
}
