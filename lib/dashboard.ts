// Loads everything the dashboard shows from the database, for the logged-in user's business.
// Row Level Security decides what each role gets back (e.g. only owners/admins receive finances).
import { cache } from "react";
import { hireCost } from "@/lib/costs";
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
  const soon = (d: Date) => daysUntil(d, today) <= REMIND_DAYS;

  const [jobsQ, hiresQ, staffQ, timeQ, moneyQ, certsQ] = await Promise.all([
    supabase.from("jobs").select("id, name, site_address, start_date, due_date, status, value, customer:customers(company_name), job_assignments(employee:employees(full_name))")
      .eq("archived", false).in("status", ["planned", "in_progress", "on_hold"]).order("due_date", { nullsFirst: false }).limit(50),
    supabase.from("hires").select("id, machine, supplier, start_date, expected_return, actual_return, rate, rate_period, job:jobs(name)").is("actual_return", null).limit(100),
    supabase.from("employees").select("id, full_name, job_title").eq("archived", false).neq("employment_status", "left").order("full_name").limit(200),
    supabase.from("time_entries").select("employee_id, clock_in, clock_out, job:jobs(name)").gte("clock_in", weekAgo).limit(2000),
    supabase.from("transactions").select("id, date, direction, amount, status, due_date, description, supplier, customer:customers(company_name)")
      .gte("date", addDays(today, -400).toISOString().slice(0, 10)).limit(5000),
    supabase.from("employee_certificates").select("id, name, expires_on, employee:employees(id, full_name)").not("expires_on", "is", null).limit(500),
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
    costToDate: hireCost(h, today),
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

  // ---------- Needs your attention ----------
  const reminders: Reminder[] = [];
  for (const h of hires) {
    if (h.returnDue && soon(h.returnDue)) {
      const late = daysUntil(h.returnDue, today) < 0;
      reminders.push({ id: `hire-${h.id}`, title: late ? `${h.machine} hire overdue` : `${h.machine} due back`, detail: `${h.supplier} · ${h.job}`, category: "Machinery hire", due: h.returnDue, href: `/machinery/${h.id}` });
    }
  }
  for (const j of jobs) {
    if (j.due && daysUntil(j.due, today) <= 14) reminders.push({ id: `job-${j.id}`, title: `${j.name} deadline`, detail: j.customer, category: "Job deadline", due: j.due, href: `/jobs/${j.id}` });
  }
  for (const t of (moneyQ.data ?? []) as unknown as Rows) {
    if (t.status !== "unpaid") continue;
    const due = local(t.due_date ?? t.date);
    if (t.direction === "in" && daysUntil(due, today) <= 7) {
      reminders.push({ id: `tx-${t.id}`, title: daysUntil(due, today) < 0 ? "Customer payment overdue" : "Customer payment due", detail: `${t.customer?.company_name ?? t.description ?? "Payment"} · ${formatMoney(Number(t.amount))}`, category: "Customer invoice", due, href: `/finances/${t.id}` });
    } else if (t.direction === "out" && daysUntil(due, today) <= 14) {
      reminders.push({ id: `tx-${t.id}`, title: "Supplier payment due", detail: `${t.supplier ?? t.description ?? "Payment"} · ${formatMoney(Number(t.amount))}`, category: "Supplier payment", due, href: `/finances/${t.id}` });
    }
  }
  for (const c of (certsQ.data ?? []) as unknown as Rows) {
    const due = local(c.expires_on);
    if (soon(due) && c.employee) reminders.push({ id: `cert-${c.id}`, title: `${c.name} expires`, detail: c.employee.full_name, category: "Qualification", due, href: `/employees/${c.employee.id}` });
  }
  const missing = employees.filter((e) => e.timesheetMissing);
  if (missing.length && jobs.length) {
    reminders.push({ id: "timesheets", title: "No timesheets in the last 7 days", detail: missing.slice(0, 3).map((e) => e.name).join(", ") + (missing.length > 3 ? ` +${missing.length - 3} more` : ""), category: "Timesheet", due: addDays(today, 0), href: "/timesheets" });
  }

  return { jobs, hires, employees, money, reminders };
});

export const attentionCount = (reminders: Reminder[], today = new Date()) => reminders.filter((r) => daysUntil(r.due, today) <= 7).length;
