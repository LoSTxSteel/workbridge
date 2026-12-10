import { createClient } from "@/lib/supabase/server";
import { periodRange, type Period, type Range } from "@/lib/finance";
import type { HireRow, InvoiceRow, JobRow, TimeRow, Tx } from "@/lib/reports";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const local = (v: string) => new Date(`${v}T00:00:00`);

/** Reads ?period=month|quarter|year|custom&from=&to= safely; defaults to this year. */
export function readRange(sp: { period?: string; from?: string; to?: string }): { period: Period; range: Range } {
  const today = new Date();
  if (sp.period === "custom" && DATE.test(sp.from ?? "") && DATE.test(sp.to ?? "") && sp.from! <= sp.to!) {
    return { period: "custom", range: { from: local(sp.from!), to: local(sp.to!) } };
  }
  const period = (["week", "month", "quarter", "year"].includes(sp.period ?? "") ? sp.period : "year") as Exclude<Period, "custom">;
  return { period, range: periodRange(period, today) };
}

type Any = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Everything the reports need. RLS limits it to the user's own business (and finances to owners/admins). */
export async function loadReportData(range: Range) {
  const supabase = await createClient();
  const from = iso(range.from);
  const to = iso(range.to);
  const [txQ, allTxQ, jobsQ, hiresQ, timeQ, invQ] = await Promise.all([
    supabase.from("transactions").select("date, direction, amount, category, status, job_id, description, supplier, reference, customer:customers(company_name), job:jobs(name)").gte("date", from).lte("date", to).order("date").limit(10000),
    supabase.from("transactions").select("date, direction, amount, category, status, job_id").not("job_id", "is", null).limit(20000),
    supabase.from("jobs").select("id, name, status, value, customer:customers(company_name)").eq("archived", false).limit(2000),
    supabase.from("hires").select("job_id, start_date, actual_return, rate, rate_period").not("job_id", "is", null).limit(5000),
    supabase.from("time_entries").select("job_id, status, employee_id, clock_in, clock_out, break_minutes, employee:employees(full_name, pay_type, pay_rate)").in("status", ["submitted", "approved"]).limit(20000),
    supabase.from("document_totals").select("job_id, total, status").eq("kind", "invoice").not("job_id", "is", null).limit(5000),
  ]);
  const num = (r: Any) => ({ ...r, amount: Number(r.amount) });
  const time = ((timeQ.data ?? []) as unknown as TimeRow[]);
  return {
    periodTx: ((txQ.data ?? []) as unknown as Any[]).map(num) as (Tx & Any)[],
    jobTx: ((allTxQ.data ?? []) as unknown as Any[]).map(num) as Tx[],
    jobs: ((jobsQ.data ?? []) as unknown as Any[]).map((j) => ({ id: j.id, name: j.name, status: j.status, value: j.value === null ? null : Number(j.value), customer: j.customer?.company_name ?? null })) as JobRow[],
    hires: (hiresQ.data ?? []) as unknown as HireRow[],
    time,
    periodTime: time.filter((t) => t.clock_in >= from && t.clock_in.slice(0, 10) <= to),
    invoices: ((invQ.data ?? []) as unknown as Any[]).map((d) => ({ job_id: d.job_id, total: Number(d.total), status: d.status })) as InvoiceRow[],
  };
}
