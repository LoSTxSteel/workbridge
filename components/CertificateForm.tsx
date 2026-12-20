"use client";

import { useActionState } from "react";
import { Plus } from "lucide-react";
import { addCertificate } from "@/app/(app)/[section]/[id]/actions";
import { SubmitButton } from "@/components/SubmitButton";

const field = "rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm mt-1 block w-full";
const SUGGESTIONS = ["CSCS Green Card (Labourer)", "CSCS Blue Card (Skilled Worker)", "CSCS Gold Card (Supervisor)", "CPCS A59 360° Excavator", "CPCS A09 Forward Tipping Dumper", "CPCS A17 Telehandler", "NPORS N402 Excavator", "IPAF (MEWPs)", "PASMA (Mobile towers)", "SMSTS", "SSSTS", "NRSWA Street Works", "First Aid at Work", "Emergency First Aid at Work", "Asbestos Awareness", "Manual Handling", "Abrasive Wheels", "Confined Spaces"];

/** Add a card, ticket or course with a photo of it. No employeeId = the logged-in person adding their own. */
export function CertificateForm({ employeeId = null, firstName }: { employeeId?: string | null; firstName?: string }) {
  const [state, action] = useActionState(addCertificate.bind(null, employeeId), undefined);
  return (
    <form action={action} key={state?.ok} className="mt-5 space-y-4 border-t border-slate-100 pt-5">
      <p className="text-sm font-semibold text-slate-900">Add a card, ticket or course</p>
      <label className="block text-sm font-medium text-slate-700">
        Name
        <input name="name" list="cert-suggestions" required maxLength={200} placeholder="Start typing, e.g. CSCS" className={field} />
        <span className="mt-1 block text-xs font-normal text-slate-500">Pick from the list or type your own.</span>
        <datalist id="cert-suggestions">{SUGGESTIONS.map((n) => <option key={n} value={n} />)}</datalist>
      </label>
      <fieldset>
        <legend className="text-sm font-medium text-slate-700">What is it?</legend>
        <div className="mt-1 grid gap-2 sm:grid-cols-2">
          <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-blue-50">
            <input type="radio" name="kind" value="qualification" defaultChecked className="mt-0.5" />
            <span><span className="font-medium text-slate-900">Qualification / card</span><span className="block text-xs text-slate-500">A card or certificate, e.g. CSCS, CPCS, NPORS.</span></span>
          </label>
          <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-blue-50">
            <input type="radio" name="kind" value="training" className="mt-0.5" />
            <span><span className="font-medium text-slate-900">Training course</span><span className="block text-xs text-slate-500">A course that needs refreshing, e.g. First Aid.</span></span>
          </label>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          Expiry date
          <input name="expires_on" type="date" className={field} />
          <span className="mt-1 block text-xs font-normal text-slate-500">As printed on the card. Leave empty if it never expires.</span>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Photo of the card
          <input name="photo" type="file" accept="image/*,application/pdf" className="mt-1 block w-full text-sm text-slate-700 file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-medium" />
          <span className="mt-1 block text-xs font-normal text-slate-500">A photo or PDF, front of the card. Managers can view it.</span>
        </label>
      </div>
      {state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{state.ok}</p>}
      <SubmitButton className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-500">
        <Plus className="h-4 w-4" aria-hidden />{firstName ? `Add to ${firstName}'s record` : "Add to my record"}
      </SubmitButton>
    </form>
  );
}
