"use client";
import { useActionState } from "react";
import { SubmitButton } from "@/components/SubmitButton";
import { uploadPlantCertificate } from "./plantActions";

type State = { error?: string; ok?: string } | undefined;

export function UploadPlantCertificate({ plantId }: { plantId: string }) {
  const [state, action] = useActionState<State, FormData>(uploadPlantCertificate.bind(null, plantId), undefined);
  return (
    <form action={action} className="space-y-3">
      <label className="block text-sm font-medium text-slate-700">
        Upload a test certificate
        <input type="file" name="file" required accept=".pdf,.jpg,.jpeg,.png,.heic,.webp" className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-full file:border-0 file:bg-mint file:px-4 file:py-2 file:text-sm file:font-semibold file:text-brand-600" />
        <span className="mt-1 block text-xs font-normal text-slate-500">PDF or a photo of it, up to 4 MB.</span>
      </label>
      <label className="block text-sm font-medium text-slate-700">
        Certificate expires on (optional)
        <input type="date" name="expires_on" className="mt-1 block rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900" />
        <span className="mt-1 block text-xs font-normal text-slate-500">You&apos;ll get a reminder before it runs out.</span>
      </label>
      <SubmitButton className="rounded-full bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-500">Upload</SubmitButton>
      {state?.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
      {state?.ok && <p role="status" className="text-sm text-emerald-700">{state.ok}</p>}
    </form>
  );
}
