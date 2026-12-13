import Link from "next/link";
import { Palmtree, Receipt } from "lucide-react";
import { Card } from "@/components/ui";
import { MyReminders } from "@/components/MyReminders";
import { formatDate, formatMoney } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

const day = (v: string | null) => (v ? formatDate(new Date(`${v}T00:00:00`)) : "—");

/** Dashboard for a normal team member: their reminders, their jobs, their expenses. No business figures. */
export async function EmployeeHome({ name }: { name: string }) {
  const supabase = await createClient();
  const [jobsQ, expQ] = await Promise.all([
    supabase.from("my_assigned_jobs").select("id, name, site_address, start_date, due_date, status").in("status", ["planned", "in_progress", "on_hold"]).order("start_date", { nullsFirst: false }).limit(10),
    supabase.from("expenses").select("amount, status").in("status", ["submitted", "approved"]),
  ]);
  const jobs = (jobsQ.data ?? []) as { id: string; name: string; site_address: string | null; start_date: string | null; due_date: string | null; status: string }[];
  const exp = (expQ.data ?? []) as { amount: string; status: string }[];
  const waiting = exp.filter((e) => e.status === "submitted");
  const owed = exp.filter((e) => e.status === "approved").reduce((s, e) => s + Number(e.amount), 0);
  const btn = "inline-flex items-center gap-2 rounded-full border border-slate-300 bg-card px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Hi {name.split(" ")[0]}</h1>
          <p className="text-sm text-slate-500">Your jobs, reminders and requests.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/leave" className={btn}><Palmtree className="h-4 w-4" aria-hidden />Apply for leave</Link>
          <Link href="/expenses" className={btn}><Receipt className="h-4 w-4" aria-hidden />Add an expense</Link>
        </div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Your reminders" subtitle="Tickets expiring in the next 60 days, and your leave" href="/reminders">
          <MyReminders limitDays={60} />
        </Card>
        <Card title="Your jobs" href="/my-jobs">
          {jobs.length === 0 ? <p className="text-sm text-slate-500">You&apos;re not on any jobs yet.</p> : (
            <ul className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <li key={j.id} className="py-2.5 text-sm">
                  <p className="font-medium text-slate-900">{j.name}</p>
                  <p className="text-xs text-slate-500">{day(j.start_date)} to {day(j.due_date)}{j.site_address ? ` · ${j.site_address.split("\n")[0]}` : ""}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Your expenses" href="/expenses">
          <p className="text-sm text-slate-700">
            {waiting.length ? `${waiting.length} waiting for your manager to approve.` : "Nothing waiting for approval."}
            {owed > 0 && <> {formatMoney(owed)} approved and due to be paid back to you.</>}
          </p>
        </Card>
      </div>
    </div>
  );
}
