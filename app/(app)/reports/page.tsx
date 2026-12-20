import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { Card, Stat } from "@/components/ui";
import { formatDate, formatMoney } from "@/lib/dates";
import { buckets, fromMoneyRows, summarise } from "@/lib/finance";
import { iso, loadReportData, readRange } from "@/lib/reportData";
import { jobProfit, spendByCategory } from "@/lib/reports";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { lastMonth } from "@/lib/accountantPack";
import { AccountantPack } from "./AccountantPack";
import dynamic from "next/dynamic";

const MonthlyChart = dynamic(() => import("./MonthlyChart").then((m) => m.MonthlyChart), { loading: () => <div className="h-72 animate-pulse rounded-lg bg-slate-50" /> });

const PERIODS = [["month", "This month"], ["quarter", "This quarter"], ["year", "This year"]] as const;
const th = "px-3 py-2.5 font-medium";
const td = "px-3 py-2.5";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<{ period?: string; from?: string; to?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") notFound();
  const { period, range } = readRange(await searchParams);
  const today = new Date();
  const [d, acct] = await Promise.all([loadReportData(range), (await createClient()).from("businesses").select("accountant_email").eq("id", me!.member!.business!.id).maybeSingle()]);

  const { transactions, invoices } = fromMoneyRows(d.periodTx.map((t) => ({ date: t.date, direction: t.direction, amount: t.amount, status: t.status as "paid" | "unpaid", due_date: null })));
  const s = summarise(transactions, invoices, range, today);
  const spend = spendByCategory(d.periodTx);
  const spendTotal = spend.reduce((a, r) => a + r.amount, 0);
  const jobs = jobProfit(d.jobs, d.jobTx, d.hires, d.invoices, today);
  const q = `from=${iso(range.from)}&to=${iso(range.to)}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Reports</h1>
          <p className="text-sm text-slate-500">{formatDate(range.from)} – {formatDate(range.to)}</p>
        </div>
        <form className="flex flex-wrap items-end gap-2 text-sm">
          <nav className="flex flex-wrap gap-1 rounded-full bg-slate-100 p-1 text-xs font-semibold" aria-label="Report period">
            {PERIODS.map(([v, l]) => (
              <Link key={v} href={`/reports?period=${v}`} aria-current={period === v ? "page" : undefined} className={`rounded-md px-3.5 py-1.5 ${period === v ? "bg-slate-900 text-card" : "text-slate-600 hover:text-slate-900"}`}>{l}</Link>
            ))}
          </nav>
          <input type="hidden" name="period" value="custom" />
          <label className="text-xs text-slate-500">From<input type="date" name="from" defaultValue={iso(range.from)} className="mt-0.5 block rounded-lg border border-slate-300 bg-card px-2 py-1.5 text-slate-900" /></label>
          <label className="text-xs text-slate-500">To<input type="date" name="to" defaultValue={iso(range.to)} className="mt-0.5 block rounded-lg border border-slate-300 bg-card px-2 py-1.5 text-slate-900" /></label>
          <button className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50">Show</button>
        </form>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Money received" value={formatMoney(s.received)} />
        <Stat label="Money spent" value={formatMoney(s.spent)} />
        <Stat label="Net cash flow" value={formatMoney(s.netCash)} tone={s.netCash < 0 ? "red" : undefined} />
        <Stat label="Income recorded − costs paid" value={formatMoney(s.estimatedProfit)} tone={s.estimatedProfit < 0 ? "red" : undefined} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Money in and out" subtitle="Payments actually received and made" className="lg:col-span-2">
          <MonthlyChart data={buckets(transactions, range)} />
        </Card>
        <Card title="Spending by category" subtitle={`${formatMoney(spendTotal)} recorded`}>
          <ul className="space-y-2 text-sm">
            {spend.map((r) => (
              <li key={r.category}>
                <div className="flex justify-between"><span className="text-slate-700">{r.category}</span><span className="font-medium text-slate-900">{formatMoney(r.amount)}</span></div>
                <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-brand-500" style={{ width: `${spendTotal ? (r.amount / spendTotal) * 100 : 0}%` }} /></div>
              </li>
            ))}
            {spend.length === 0 && <li className="text-slate-500">No costs recorded in this period.</li>}
          </ul>
        </Card>
      </div>

      <Card title="Profit by job" subtitle="Whole life of each current job: labour from Labour and Subcontractor payments, hire from hire records, other costs from Finances" href={`/reports/export?type=jobs&${q}`}>
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-y border-slate-100 bg-slate-50 text-xs font-medium text-slate-500">
              <tr><th className={th}>Job</th><th className={`${th} text-right`}>Value</th><th className={`${th} text-right`}>Labour</th><th className={`${th} text-right`}>Hire</th><th className={`${th} text-right`}>Other</th><th className={`${th} text-right`}>Profit</th><th className={`${th} text-right`}>Margin</th><th className={`${th} text-right`}>Invoiced</th><th className={`${th} text-right`}>Received</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className={td}><Link href={`/jobs/${j.id}`} className="font-medium text-slate-900 hover:text-brand-600">{j.name}</Link><p className="text-xs text-slate-500">{j.customer ?? "—"}</p></td>
                  <td className={`${td} text-right`}>{formatMoney(j.value)}</td>
                  <td className={`${td} text-right text-slate-600`}>{formatMoney(j.labour)}</td>
                  <td className={`${td} text-right text-slate-600`}>{formatMoney(j.hire)}</td>
                  <td className={`${td} text-right text-slate-600`}>{formatMoney(j.other)}</td>
                  <td className={`${td} text-right font-semibold ${j.profit < 0 ? "text-red-600" : "text-emerald-600"}`}>{formatMoney(j.profit)}</td>
                  <td className={`${td} text-right text-slate-600`}>{j.margin === null ? "—" : `${j.margin}%`}</td>
                  <td className={`${td} text-right text-slate-600`}>{formatMoney(j.invoiced)}</td>
                  <td className={`${td} text-right text-slate-600`}>{formatMoney(j.received)}</td>
                </tr>
              ))}
              {jobs.length === 0 && <tr><td className={td} colSpan={9}>No jobs yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>


      <Card title="Send to your accountant" subtitle="Everything for one month in a single Excel file">
        <AccountantPack defaultMonth={lastMonth(today)} savedEmail={acct.data?.accountant_email ?? null} />
      </Card>

      <div className="flex flex-wrap gap-3">
        {[["transactions", "All transactions"], ["jobs", "Profit by job"]] .map(([type, label]) => (
          <a key={type} href={`/reports/export?type=${type}&${q}`} className="inline-flex items-center gap-2 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Download className="h-4 w-4" aria-hidden /> {label} (Excel)
          </a>
        ))}
      </div>
    </div>
  );
}
