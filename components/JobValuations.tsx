import Link from "next/link";
import { Badge, Card, Stat, type Tone } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ValuationForm, VariationForm } from "@/components/ValuationForms";
import { formatDate } from "@/lib/dates";
import { valuationSummary } from "@/lib/valuations";
import { createClient } from "@/lib/supabase/server";
import { deleteLastValuation, setVariationStatus } from "@/app/(app)/[section]/[id]/valuationActions";

const gbp = (n: number) => `£${n.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const VAR_TONE: Record<string, Tone> = { pending: "amber", approved: "green", rejected: "grey" };
const VAR_LABEL: Record<string, string> = { pending: "Waiting", approved: "Approved", rejected: "Rejected" };

/** Job page "Valuations" tab (owners and admins): contract sum, variations, and stage payments. */
export async function JobValuations({ jobId, contractSum }: { jobId: string; contractSum: number }) {
  const supabase = await createClient();
  const [varQ, valQ] = await Promise.all([
    supabase.from("job_variations").select("id, ref, description, amount, status").eq("job_id", jobId).order("created_at"),
    supabase.from("job_valuations").select("id, number, valued_on, contract_done, variations_done, previous, notes, invoice:documents(id, number, status)").eq("job_id", jobId).order("number", { ascending: false }),
  ]);
  const variations = ((varQ.data ?? []) as { id: string; ref: string; description: string; amount: number; status: string }[]).map((v) => ({ ...v, amount: Number(v.amount) }));
  const valuations = ((valQ.data ?? []) as unknown as { id: string; number: number; valued_on: string; contract_done: number; variations_done: number; previous: number; notes: string; invoice: { id: string; number: string; status: string } | null }[])
    .map((v) => ({ ...v, contract_done: Number(v.contract_done), variations_done: Number(v.variations_done), previous: Number(v.previous) }));
  const s = valuationSummary(contractSum, variations, valuations);

  return (
    <div className="space-y-5 lg:col-span-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Contract sum" value={gbp(s.contractSum)} />
        <Stat label="Approved variations" value={gbp(s.approved)} />
        <Stat label="Valued to date" value={gbp(s.toDate)} />
        <Stat label="Left to value" value={gbp(s.remaining)} tone={s.remaining < 0 ? "red" : undefined} />
      </div>
      {contractSum === 0 && <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">Set the job&apos;s value on the Details tab to use it as the contract sum.</p>}

      <Card title="Valuations" subtitle="Each month, enter the value of work done to date. The invoice is for the increase since last time.">
        <ValuationForm jobId={jobId} contractSum={s.contractSum} approved={s.approved} previous={s.previous} nextNumber={s.nextNumber} />
        {valuations.length > 0 && (
          <div className="mt-6 overflow-x-auto border-t border-slate-100 pt-4">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs font-semibold uppercase text-slate-400"><th className="pb-2 pr-3">No.</th><th className="pb-2 pr-3">Date</th><th className="pb-2 pr-3 text-right">Gross to date</th><th className="pb-2 pr-3 text-right">This valuation</th><th className="pb-2 pr-3">Invoice</th><th className="pb-2" /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {valuations.map((v, i) => {
                  const gross = v.contract_done + v.variations_done;
                  return (
                    <tr key={v.id}>
                      <td className="py-2 pr-3 font-semibold text-slate-900">{v.number}</td>
                      <td className="py-2 pr-3 text-slate-600">{formatDate(new Date(`${v.valued_on}T00:00:00`))}</td>
                      <td className="py-2 pr-3 text-right text-slate-700">{gbp(gross)}</td>
                      <td className="py-2 pr-3 text-right font-semibold text-slate-900">{gbp(gross - v.previous)}</td>
                      <td className="py-2 pr-3">{v.invoice ? <Link href={`/invoices/${v.invoice.id}`} className="font-medium text-brand-600 hover:text-brand-500">{v.invoice.number}</Link> : <span className="text-slate-400">Deleted</span>} {v.invoice && <Badge tone={v.invoice.status === "draft" ? "grey" : v.invoice.status === "paid" ? "green" : "blue"}>{v.invoice.status}</Badge>}</td>
                      <td className="py-2 text-right">{i === 0 && (!v.invoice || v.invoice.status === "draft") && <form action={deleteLastValuation.bind(null, jobId, v.id)}><SubmitButton className="text-xs font-medium text-red-600 hover:text-red-700">Undo</SubmitButton></form>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Variations" subtitle="Extra work or omissions agreed with the customer. Only approved ones can be valued.">
        <VariationForm jobId={jobId} />
        {variations.length > 0 && (
          <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {variations.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0"><span className="font-semibold text-slate-900">{v.ref}</span> <span className="text-slate-700">{v.description}</span></span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className={`font-semibold ${v.amount < 0 ? "text-red-600" : "text-slate-900"}`}>{v.amount < 0 ? `−${gbp(-v.amount)}` : gbp(v.amount)}</span>
                  <Badge tone={VAR_TONE[v.status]}>{VAR_LABEL[v.status]}</Badge>
                  {v.status !== "approved" && <form action={setVariationStatus.bind(null, jobId, v.id, "approved")}><SubmitButton className="text-xs font-semibold text-emerald-700 hover:text-emerald-600">Approve</SubmitButton></form>}
                  {v.status === "pending" && <form action={setVariationStatus.bind(null, jobId, v.id, "rejected")}><SubmitButton className="text-xs font-semibold text-slate-500 hover:text-slate-700">Reject</SubmitButton></form>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {s.pending !== 0 && <p className="mt-3 text-sm text-amber-700">{gbp(s.pending)} of variations still waiting for approval.</p>}
      </Card>
    </div>
  );
}
