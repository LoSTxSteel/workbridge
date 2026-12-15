import Link from "next/link";
import { Download, X } from "lucide-react";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { formatDate, formatMoney } from "@/lib/dates";
import { payByMonth, payTotals, taxYearOf, taxYearRange, type PayRow } from "@/lib/pay";
import { createClient } from "@/lib/supabase/server";
import { deletePayRecord } from "./actions";
import { AddPayForm, BankBox } from "./BankForms";

type Pay = PayRow & { id: string; period: string | null; method: string; notes: string | null };
const d = (iso: string) => formatDate(new Date(`${iso}T00:00:00`));

/** Bank details, pay log and the tax year's totals for one worker.
 *  Shown to the worker themselves (My pay) and to owners, admins and managers (employee page). The database enforces this. */
export async function PayPanel({ employeeId, isStaff, year, basePath }: { employeeId: string; isStaff: boolean; year?: number; basePath: string }) {
  const supabase = await createClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const y = year ?? taxYearOf(todayIso);
  const range = taxYearRange(y);
  const [summaryQ, payQ, logQ] = await Promise.all([
    supabase.rpc("bank_details_summary", { emp: employeeId }),
    supabase.from("pay_records").select("id, paid_on, period, gross, tax, ni, pension, other_deductions, net, method, notes").eq("employee_id", employeeId).gte("paid_on", range.start).lte("paid_on", range.end).order("paid_on", { ascending: false }),
    supabase.from("bank_access_log").select("action, by_name, created_at").eq("employee_id", employeeId).order("created_at", { ascending: false }).limit(5),
  ]);
  if (summaryQ.error) return null; // not allowed: show nothing
  const summary = ((summaryQ.data ?? []) as { account_name: string; sort_last2: string; last4: string }[])[0] ?? null;
  const pays = (payQ.data ?? []) as Pay[];
  const t = payTotals(pays);
  const months = payByMonth(pays, y);
  const log = (logQ.data ?? []) as { action: string; by_name: string | null; created_at: string }[];
  const yearLink = (n: number) => `${basePath}${basePath.includes("?") ? "&" : "?"}year=${n}`;

  return (
    <div id="pay" className="grid scroll-mt-20 gap-6 lg:grid-cols-3">
      <Card title="Bank details" subtitle="Only this person and the firm's owners, admins and managers can see these. Stored encrypted." className="lg:col-span-1">
        <BankBox employeeId={employeeId} summary={summary} canChange />
        {log.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <p className="text-xs font-semibold text-slate-500">Recent activity</p>
            <ul className="mt-2 space-y-1 text-xs text-slate-600">
              {log.map((l) => <li key={l.created_at}>{l.action === "viewed" ? "Shown in full" : l.action === "changed" ? "Changed" : "Removed"} by {l.by_name ?? "someone"}, {formatDate(new Date(l.created_at))}</li>)}
            </ul>
          </div>
        )}
      </Card>

      <Card title={`Pay, tax year ${range.label}`} subtitle={`${d(range.start)} to ${d(range.end)}`} className="lg:col-span-2">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <Link href={yearLink(y - 1)} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">← {taxYearRange(y - 1).label}</Link>
          {y < taxYearOf(todayIso) && <Link href={yearLink(y + 1)} className="rounded-full px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">{taxYearRange(y + 1).label} →</Link>}
          <a href={`/pay/export?employee=${employeeId}&year=${y}`} className="ml-auto inline-flex items-center gap-2 rounded-full border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"><Download className="h-4 w-4" aria-hidden />Excel</a>
        </div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[["Gross pay", t.gross], ["Tax", t.tax], ["National Insurance", t.ni], ["Take-home (net)", t.net]].map(([k, v]) => (
            <div key={k as string} className="rounded-xl bg-slate-50 p-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="text-lg font-semibold text-slate-900">{formatMoney(v as number)}</dd></div>
          ))}
        </dl>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-slate-500"><th className="py-1.5 font-medium">Month</th><th className="py-1.5 text-right font-medium">Gross</th><th className="py-1.5 text-right font-medium">Net</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {months.map((m) => (
                <tr key={m.key}><td className="py-1.5 text-slate-700">{new Date(`${m.key}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}</td><td className="py-1.5 text-right tabular-nums">{m.gross ? formatMoney(m.gross) : "—"}</td><td className="py-1.5 text-right tabular-nums">{m.net ? formatMoney(m.net) : "—"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <h3 className="mt-6 text-sm font-semibold text-slate-900">Payments ({t.count})</h3>
        {pays.length === 0 ? <p className="mt-2 text-sm text-slate-500">No payments recorded in this tax year.</p> : (
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {pays.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="font-medium text-slate-900">{d(p.paid_on)}{p.period ? ` · ${p.period}` : ""}</span>
                  <span className="block text-xs text-slate-500">Gross {formatMoney(Number(p.gross))} · deductions {formatMoney(Number(p.gross) - Number(p.net))} · {p.method}{p.notes ? ` · ${p.notes}` : ""}</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums text-slate-900">{formatMoney(Number(p.net))}</span>
                  {isStaff && (
                    <form action={deletePayRecord.bind(null, p.id)}>
                      <SubmitButton aria-label="Remove this payment" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
                    </form>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        {isStaff && <div className="mt-5 border-t border-slate-100 pt-5"><h3 className="mb-3 text-sm font-semibold text-slate-900">Record a payment</h3><AddPayForm employeeId={employeeId} today={todayIso} /></div>}
        <p className="mt-4 text-xs text-slate-500">This is a record of what was paid. It doesn&apos;t work out tax or send anything to HMRC; use your payroll software or accountant for that.</p>
      </Card>
    </div>
  );
}
