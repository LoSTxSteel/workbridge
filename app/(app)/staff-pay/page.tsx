import Link from "next/link";
import { notFound } from "next/navigation";
import { Card } from "@/components/ui";
import { formatMoney } from "@/lib/dates";
import { payTotals, taxYearOf, taxYearRange, type PayRow } from "@/lib/pay";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { RevealAll } from "./RevealAll";
import { PayImport } from "./PayImport";

export const metadata = { title: "Staff pay — Worksbridge" };

/** Everyone's pay this tax year, for owners, admins and managers. Click a person to see their pay, record a payment or manage bank details. */
export default async function StaffPayPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!role || role === "employee") notFound(); // the database also returns nothing to them
  const todayYear = taxYearOf(new Date().toISOString().slice(0, 10));
  const asked = Number((await searchParams).year);
  const y = Number.isInteger(asked) && asked > 2000 && asked <= todayYear ? asked : todayYear;
  const r = taxYearRange(y);
  const supabase = await createClient();
  const [empQ, payQ] = await Promise.all([
    supabase.from("employees").select("id, full_name, job_title, employment_status").eq("archived", false).order("full_name"),
    supabase.from("pay_records").select("employee_id, paid_on, gross, tax, ni, pension, other_deductions, net").gte("paid_on", r.start).lte("paid_on", r.end),
  ]);
  const pays = (payQ.data ?? []) as (PayRow & { employee_id: string })[];
  const people = (empQ.data ?? []) as { id: string; full_name: string; job_title: string | null; employment_status: string }[];
  const all = payTotals(pays);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Staff pay</h1>
          <p className="text-sm text-slate-500">Tax year {r.label}. Only owners, admins and managers can see this page.</p>
        </div>
        <div className="flex gap-2 text-sm">
          <Link href={`/staff-pay?year=${y - 1}`} className="rounded-md px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">← {taxYearRange(y - 1).label}</Link>
          {y < todayYear && <Link href={`/staff-pay?year=${y + 1}`} className="rounded-md px-3 py-1.5 font-medium text-brand-600 hover:bg-slate-100">{taxYearRange(y + 1).label} →</Link>}
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["Gross pay", all.gross], ["Tax", all.tax], ["National Insurance", all.ni], ["Take-home (net)", all.net]].map(([k, v]) => (
          <div key={k as string} className="rounded-lg border border-slate-200 bg-card p-4"><dt className="text-xs text-slate-500">{k}</dt><dd className="text-xl font-semibold text-slate-900">{formatMoney(v as number)}</dd></div>
        ))}
      </dl>
      <details className="rounded-lg border border-slate-200 bg-card p-5">
        <summary className="cursor-pointer text-sm font-semibold text-slate-900">Bring across past pay from your old payroll</summary>
        <div className="mt-3"><PayImport /></div>
      </details>
      <Card title="Bank details to pay people" subtitle="Sort codes and account numbers for everyone with bank details saved. Needs your 6-digit code; every view is logged.">
        <RevealAll names={Object.fromEntries(people.map((p) => [p.id, p.full_name]))} />
      </Card>
      <Card title="Everyone" subtitle="Click a person to record a payment, see each payment, download their year or manage bank details.">
        {people.length === 0 ? <p className="text-sm text-slate-500">No staff yet. Add them under Employees.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-slate-500"><th className="py-2 font-medium">Name</th><th className="py-2 text-right font-medium">Payments</th><th className="py-2 text-right font-medium">Gross</th><th className="py-2 text-right font-medium">Net</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {people.map((p) => {
                  const t = payTotals(pays.filter((x) => x.employee_id === p.id));
                  return (
                    <tr key={p.id}>
                      <td className="py-2.5">
                        <Link href={`/employees/${p.id}?year=${y}#pay`} className="font-medium text-brand-600 hover:text-brand-500">{p.full_name}</Link>
                        <span className="block text-xs text-slate-500">{[p.job_title, p.employment_status === "left" ? "Left" : null].filter(Boolean).join(" · ")}</span>
                      </td>
                      <td className="py-2.5 text-right tabular-nums">{t.count}</td>
                      <td className="py-2.5 text-right tabular-nums">{t.count ? formatMoney(t.gross) : "—"}</td>
                      <td className="py-2.5 text-right tabular-nums font-semibold">{t.count ? formatMoney(t.net) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
