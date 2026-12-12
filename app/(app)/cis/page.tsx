import Link from "next/link";
import { redirect } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { CIS_STATUS, cisMonth, cisRate } from "@/lib/cis";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { deleteCisPayment } from "./actions";
import { loadCisPayments, monthFor, summarise } from "./data";
import { PayForm } from "./PayForm";

const gbp = (n: number) => n.toLocaleString("en-GB", { style: "currency", currency: "GBP" });
const nice = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function CisPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") redirect("/");
  const today = new Date().toISOString().slice(0, 10);
  const m = monthFor((await searchParams).month, today);

  const supabase = await createClient();
  const [subsQ, jobsQ, rows] = await Promise.all([
    supabase.from("employees").select("id, full_name, cis_status").eq("archived", false).not("cis_status", "is", null).order("full_name"),
    supabase.from("jobs").select("id, name").eq("archived", false).order("name").limit(500),
    loadCisPayments(m.start, m.end),
  ]);
  const subs = (subsQ.data ?? []).map((s) => ({ id: s.id, name: s.full_name, rate: cisRate(s.cis_status)!, label: CIS_STATUS.find((c) => c.value === s.cis_status)!.label }));
  const summary = summarise(rows);
  const total = summary.reduce((t, s) => ({ gross: t.gross + s.gross, materials: t.materials + s.materials, deduction: t.deduction + s.deduction }), { gross: 0, materials: 0, deduction: 0 });
  // The last 12 CIS months for the picker.
  const months = Array.from({ length: 12 }, (_, i) => { const d = new Date(`${cisMonth(today).end}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() - i); return cisMonth(d.toISOString().slice(0, 10)); });

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">CIS (Construction Industry Scheme)</h1>
        <p className="mt-1 text-slate-600">
          When you pay a subcontractor for construction work, HMRC says you must hold back part of the labour cost as tax and pay it to HMRC for them.
          Record payments here: Workbridge works out how much to hold back and adds up your monthly return.
        </p>
      </div>

      <Card title="Pay a subcontractor" subtitle="Enter their invoice. We'll show what to pay them and what to keep for HMRC.">
        <div className="px-5 pb-5">
          {subs.length === 0 ? (
            <p className="text-sm text-slate-600">
              No subcontractors set up for CIS yet. Open each subcontractor on the <Link href="/employees" className="font-medium text-brand-600 hover:text-brand-500">Employees</Link> page,
              set <strong>CIS status</strong> to what HMRC told you when you verified them, and add their UTR.
            </p>
          ) : (
            <PayForm subs={subs} jobs={jobsQ.data ?? []} today={today} />
          )}
        </div>
      </Card>

      <Card title={`CIS month: ${nice(m.start)} to ${nice(m.end)}`} subtitle={`Monthly return (CIS300) due by ${nice(m.returnDue)}. Pay HMRC the amount held back.`}>
        <div className="space-y-4 px-5 pb-5">
          <form className="flex flex-wrap items-center gap-2 text-sm">
            <label htmlFor="month" className="text-slate-600">Show month</label>
            <select id="month" name="month" defaultValue={m.key} className="rounded-lg border border-slate-300 bg-card px-3 py-2 text-slate-900">
              {months.map((x) => <option key={x.key} value={x.key}>{nice(x.start)} to {nice(x.end)}</option>)}
            </select>
            <button className="rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50">Show</button>
            {rows.length > 0 && (
              <a href={`/cis/export?month=${m.key}`} className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50">
                <Download className="h-4 w-4" aria-hidden /> Download for your accountant
              </a>
            )}
          </form>

          {rows.length === 0 ? (
            <p className="text-sm text-slate-500">No CIS payments recorded in this month. If you paid no subcontractors, you may still need to tell HMRC (a &ldquo;nil return&rdquo;).</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="text-left text-xs font-medium text-slate-500">
                    <tr><th className="py-2 pr-3">Subcontractor</th><th className="py-2 pr-3">UTR</th><th className="py-2 pr-3 text-right">Total paid (excl. VAT)</th><th className="py-2 pr-3 text-right">Materials</th><th className="py-2 text-right">Tax held back</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {summary.map((s) => (
                      <tr key={s.name}><td className="py-2 pr-3 font-medium text-slate-900">{s.name}</td><td className="py-2 pr-3 text-slate-600">{s.utr ?? <span className="text-amber-600">Missing</span>}</td><td className="py-2 pr-3 text-right">{gbp(s.gross)}</td><td className="py-2 pr-3 text-right">{gbp(s.materials)}</td><td className="py-2 text-right">{gbp(s.deduction)}</td></tr>
                    ))}
                    <tr className="font-semibold text-slate-900"><td className="py-2 pr-3" colSpan={2}>Total</td><td className="py-2 pr-3 text-right">{gbp(total.gross)}</td><td className="py-2 pr-3 text-right">{gbp(total.materials)}</td><td className="py-2 text-right">{gbp(total.deduction)}</td></tr>
                  </tbody>
                </table>
              </div>
              <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                These are the figures for your CIS300 return on HMRC&apos;s website. Give each subcontractor a payment and deduction statement for the month. Always check with your accountant if you&apos;re unsure.
              </p>
              <details className="text-sm">
                <summary className="cursor-pointer font-medium text-slate-700">Payments this month ({rows.length})</summary>
                <ul className="mt-2 divide-y divide-slate-100">
                  {rows.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                      <span className="w-24 text-slate-500">{nice(r.date)}</span>
                      <span className="flex-1 font-medium text-slate-900">{r.name}{r.reference ? ` · ${r.reference}` : ""}</span>
                      <span>{gbp(r.amount)} invoice · {gbp(r.deduction)} held back · paid {gbp(r.amount - r.deduction)}</span>
                      <form action={deleteCisPayment.bind(null, r.id)}>
                        <SubmitButton className="rounded p-1 text-slate-400 hover:text-red-600" aria-label={`Delete payment to ${r.name} on ${nice(r.date)}`}><Trash2 className="h-4 w-4" aria-hidden /></SubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
