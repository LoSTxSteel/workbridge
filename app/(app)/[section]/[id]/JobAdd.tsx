"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { Camera } from "lucide-react";
import { SubmitButton } from "@/components/SubmitButton";
import { uploadJobDocument, type LoginState } from "./actions";

/** One "Add to this job" form. Shows the save result under the button; the form clears after a save. */
export function JobAddForm({ action, submitLabel, children }: { action: (s: LoginState, fd: FormData) => Promise<LoginState>; submitLabel: string; children: React.ReactNode }) {
  const [state, formAction] = useActionState<LoginState, FormData>(action, undefined);
  return (
    <form action={formAction} className="grid gap-3 pt-3 sm:grid-cols-2 lg:grid-cols-1">
      {children}
      <div className="sm:col-span-2 lg:col-span-1">
        <SubmitButton className="inline-flex w-full items-center justify-center gap-1 rounded-full bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500 sm:w-auto lg:w-full">{submitLabel}</SubmitButton>
        {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
        {state?.ok && <p role="status" className="mt-2 text-sm text-emerald-700">{state.ok}</p>}
      </div>
    </form>
  );
}

export function UploadDocument({ jobId }: { jobId: string }) {
  const [state, action] = useActionState<LoginState, FormData>(uploadJobDocument.bind(null, jobId), undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Add a document
        <input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.heic,.webp,.doc,.docx,.xls,.xlsx,.txt" className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600" />
        <span className="mt-1 block text-xs font-normal text-slate-500">PDF, photo, Word or Excel, up to 4 MB.</span>
      </label>
      <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Upload</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}

/** "Take a photo": opens the camera on a phone (a file picker on a computer), shrinks the photo to about 2000px,
 *  then uploads it as a job document. Phone photos are often over the 4 MB limit before shrinking. */
export function TakePhoto({ jobId }: { jobId: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(uploadJobDocument.bind(null, jobId), undefined);
  const [working, setWorking] = useState(false);
  const pick = useRef<HTMLInputElement>(null);

  const send = async (file: File) => {
    setWorking(true);
    try {
      const small = await shrink(file);
      const stamp = new Date().toLocaleString("en-GB", { dateStyle: "short", timeStyle: "short" }).replace(/[/:,]/g, "-").replace(/\s+/g, " ");
      const fd = new FormData();
      fd.set("file", new File([small], `Site photo ${stamp}.jpg`, { type: "image/jpeg" }));
      startTransition(() => action(fd));
    } finally {
      setWorking(false);
      if (pick.current) pick.current.value = "";
    }
  };

  return (
    <div>
      <input ref={pick} type="file" accept="image/*" capture="environment" className="sr-only" aria-label="Take a photo" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
      <button type="button" disabled={working || pending} onClick={() => pick.current?.click()} className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500 disabled:opacity-60">
        <Camera className="h-4 w-4" aria-hidden />{working || pending ? "Uploading…" : "Take a photo"}
      </button>
      {state?.error && <p role="alert" className="mt-2 text-sm text-red-600">{state.error}</p>}
      {state?.ok && !pending && <p role="status" className="mt-2 text-sm text-emerald-700">Photo added.</p>}
    </div>
  );
}

/** Longest side 2000px, JPEG at 80%: usually 300 KB to 1 MB. Falls back to the original if the browser can't read it. */
async function shrink(file: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 2000 / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("no blob"))), "image/jpeg", 0.8));
  } catch {
    return file;
  }
}
