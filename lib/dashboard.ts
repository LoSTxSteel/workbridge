// Loads everything the dashboard shows from the database, for the logged-in user's business.
// Row Level Security decides what each role gets back (e.g. only owners/admins receive finances).
import { cache } from "react";
import { hireCost, type HireLike } from "@/lib/costs";
import { addDays, daysUntil, formatMoney } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type JobStatus = "On track" | "At risk" | "Delayed" | "Starting soon";
export type Job = { id: string; name: string; customer: string; location: string; start: Date | null; due: Date | null; status: JobStatus; value: number; team: string[] };
export type Hire = { id: string; machine: string; supplier: string; job: string; returnDue: Date | null; costToDate: number; rateLabel: string };
export type Employee = { id: string; name: string; role: string; workingToday: boolean; clockedIn: boolean; job?: string; timesheetMissing: boolean };
export type Reminder = { id: string; title: string; detail: string; category: string; due: Date; href: string };
/** Plain values (no Date objects) so they can be handed to the browser-side finance chart. */
export type MoneyRow = { date: string; direction: "in" | "out"; amount: number; status: "paid" | "unpaid"; due_date: string | null };

const local = (v: string) => new Date(`${v.slice(0, 10)}T00:00:00`);
const REMIND_DAYS = 30;

type Rows = Record<string, any>[]; // eslint-disable-line @typescript-eslint/no-explicit-any

export const getDashboard = cache(async () => {
  const supabase = await createClient();
  const today = new Date();
  const weekAgo = addDays(today, -7).toISOString();

  const [jobsQ, hiresQ, staffQ, timeQ, moneyQ, dueQ, doneQ, owedQ] = await Promise.all([
    supabase.from("jobs").select("id, name, site_address, start_date, due_date, status, value, customer:customers(company_name), job_assignments(employee:employees(full_name))")
      .eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).order("due_date", { nullsFirst: false }).limit(50),
    supabase.from("hires").select("id, machine, supplier, start_date, expected_return, actual_return, rate, rate_period, job:jobs(name)").is("actual_return", null).limit(100),
    supabase.from("employees").select("id, full_name, job_title").eq("archived", false).neq("employment_status", "left").order("full_name").limit(200),
    supabase.from("time_entries").select("employee_id, clock_in, clock_out, job:jobs(name)").gte("clock_in", weekAgo).limit(2000),
    supabase.from("transactions").select("date, direction, amount, status, due_date")
      .gte("date", addDays(today, -400).toISOString().slice(0, 10)).limit(5000),
    supabase.from("due_items").select("source_key, category, title, detail, href, due_date").lte("due_date", addDays(today, REMIND_DAYS).toISOString().slice(0, 10)).limit(500),
    supabase.from("notifications").select("source_key").not("completed_at", "is", null).limit(5000),
    supabase.from("document_totals").select("issue_date, due_date, balance").eq("kind", "invoice").eq("status", "sent").gt("balance", 0).limit(2000),
  ]);

  const jobs: Job[] = ((jobsQ.data ?? []) as unknown as Rows).map((j) => {
    const start = j.start_date ? local(j.start_date) : null;
    const due = j.due_date ? local(j.due_date) : null;
    const status: JobStatus =
      due && daysUntil(due, today) < 0 ? "Delayed" :
      start && daysUntil(start, today) > 0 ? "Starting soon" :
      j.status === "on_hold" || (due && daysUntil(due, today) <= 3) ? "At risk" : "On track";
    return {
      id: j.id, name: j.name, customer: j.customer?.company_name ?? "—", location: j.site_address ?? "—", start, due, status,
      value: Number(j.value ?? 0),
      team: ((j.job_assignments ?? []) as unknown as Rows).map((a) => a.employee?.full_name).filter(Boolean),
    };
  });

  const hires: Hire[] = ((hiresQ.data ?? []) as unknown as Rows).map((h) => ({
    id: h.id, machine: h.machine, supplier: h.supplier ?? "—", job: h.job?.name ?? "No job",
    returnDue: h.expected_return ? local(h.expected_return) : null,
    costToDate: hireCost(h as unknown as HireLike, today),
    rateLabel: `${formatMoney(Number(h.rate ?? 0))}/${h.rate_period}`,
  }));

  const time = (timeQ.data ?? []) as Rows;
  const todayKey = today.toDateString();
  const employees: Employee[] = ((staffQ.data ?? []) as unknown as Rows).map((e) => {
    const mine = time.filter((t) => t.employee_id === e.id);
    const open = mine.find((t) => !t.clock_out);
    return {
      id: e.id, name: e.full_name, role: e.job_title ?? "",
      clockedIn: !!open,
      workingToday: mine.some((t) => new Date(t.clock_in).toDateString() === todayKey),
      job: open?.job?.name,
      timesheetMissing: mine.length === 0,
    };
  });

  const money: MoneyRow[] = ((moneyQ.data ?? []) as unknown as Rows).map((t) => ({ date: t.date, direction: t.direction, amount: Number(t.amount), status: t.status, due_date: t.due_date }));
  // What's still owed on sent invoices (payments already received are in the transactions above).
  for (const d of (owedQ.data ?? []) as unknown as Rows) {
    money.push({ date: d.issue_date, direction: "in", amount: Number(d.balance), status: "unpaid", due_date: d.due_date });
  }

  // ---------- Needs your attention ----------
  // Everything with a due date comes from the database's central due_items list (the same list the daily
  // reminder job uses). Items someone marked complete are left out.
  const done = new Set(((doneQ.data ?? []) as unknown as Rows).map((n) => n.source_key));
  const reminders: Reminder[] = ((dueQ.data ?? []) as unknown as Rows)
    .filter((d) => !done.has(d.source_key))
    .map((d) => ({ id: d.source_key, title: d.title, detail: d.detail, category: d.category, due: local(d.due_date), href: d.href }));
  const missing = employees.filter((e) => e.timesheetMissing);
  if (missing.length && jobs.length) {
    reminders.push({ id: "timesheets", title: "No timesheets in the last 7 days", detail: missing.slice(0, 3).map((e) => e.name).join(", ") + (missing.length > 3 ? ` +${missing.length - 3} more` : ""), category: "Timesheet", due: addDays(today, 0), href: "/timesheets" });
  }

  return { jobs, hires, employees, money, reminders };
});

/** Unread reminders for the bell in the top bar. */
export async function unreadCount() {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null).is("completed_at", null).is("dismissed_at", null);
  return count ?? 0;
}
