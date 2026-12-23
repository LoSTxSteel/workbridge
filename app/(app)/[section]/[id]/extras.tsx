import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, FileClock, Plus, Receipt, Truck, Wallet, X, HandCoins } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { toDate } from "@/components/records/display";
import { hireCost, hireOnJob, round2 } from "@/lib/costs";
import { dueLabel, formatDate, formatMoney, urgency } from "@/lib/dates";
import type { Role } from "@/lib/supabase/server";
import { createClient } from "@/lib/supabase/server";
import { URGENCY_TONE } from "@/components/ui";
import { addJobVehicle, deleteJobDocument, addKitInspection, addToJob, removeJobVehicle, assignEmployee, removeCertificate, removeKitInspection, unassignEmployee } from "./actions";
import { SubmitButton } from "@/components/SubmitButton";
import { CALCULATED } from "@/lib/reports";
import { EXPENSE_CATEGORIES, LABOUR, RESOURCES, UNITS, type Resource, type SectionKey } from "@/lib/resources";
import { InviteButton, ResetTwoFactorButton } from "./LoginButtons";
import { CertificateForm } from "@/components/CertificateForm";
import { RetentionLaw } from "@/components/RetentionLaw";
import { JobAddForm, TakePhoto, UploadDocument } from "./JobAdd";
import { SiteDiary } from "@/components/SiteDiary";
import { EmailForm } from "@/app/(app)/invoices/EmailForm";
import { emailStatement } from "@/app/(app)/invoices/emailActions";
import { JobSafety } from "@/components/JobSafety";
import { JobValuations } from "@/components/JobValuations";

const isAdmin = (role: Role) => role === "owner" || role === "admin";
const isStaff = (role: Role) => role !== "employee";
const smallButton = "inline-flex items-center gap-1 rounded-md bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-500";
const field = "rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900 sm:text-sm";


type Money = { id: string; date: string; amount: string; direction: string; category: string; description: string | null; quantity: string | null; unit: string | null };

type Row = { key: string; date: string; title: string; meta: string; amount: number; dir: "in" | "out"; icon: "in" | "out" | "hire" | "bill"; href?: string; note?: string };

export async function JobExtras({ job, role, tab }: { job: Record<string, unknown>; role: Role; tab: string }) {
  const supabase = await createClient();
  const jobId = String(job.id);
  const today = new Date();
  const money_ = tab === "money" && isStaff(role);
  const team_ = tab === "team";
  // Each tab only asks the database for what it shows.
  const none = Promise.resolve({ data: [] as unknown[] });
  const [tx, hires, team, everyone, exp, onJob, fleet, onHire, bills, ret] = await Promise.all([
    money_ && isAdmin(role) ? supabase.from("transactions").select("id, date, amount, direction, category, description, quantity, unit").eq("job_id", jobId).order("date", { ascending: false }) : none,
    money_ || team_ ? supabase.from("hires").select("id, machine, supplier, start_date, expected_return, actual_return, rate, rate_period").eq("job_id", jobId).order("start_date") : none,
    team_ ? supabase.from("job_assignments").select("employee:employees(id, full_name, job_title)").eq("job_id", jobId) : none,
    (money_ || team_) && isStaff(role) ? supabase.from("employees").select("id, full_name").eq("archived", false).neq("employment_status", "left").order("full_name") : none,
    money_ && !isAdmin(role) ? supabase.from("expenses").select("id, date, description, amount").eq("job_id", jobId).neq("status", "rejected").neq("status", "submitted") : none,
    money_ || team_ ? supabase.from("job_vehicles").select("id, on_job_from, off_job_on, vehicle:vehicles(registration, make_model), hire:hires(machine, supplier, job_id, start_date, actual_return, rate, rate_period)").eq("job_id", jobId).order("created_at") : none,
    team_ ? supabase.from("vehicles").select("id, registration, make_model").eq("archived", false).order("registration") : none,
    team_ ? supabase.from("hires").select("id, machine, supplier").is("actual_return", null).order("machine") : none,
    money_ && isAdmin(role) ? supabase.from("bills").select("id, supplier, invoice_number, amount, due_date").eq("job_id", jobId).eq("status", "unpaid").eq("archived", false) : none,
    money_ && isAdmin(role) ? supabase.from("job_retentions").select("held, outstanding, retention_received, retention_first_due, retention_final_due").eq("job_id", jobId) : none,
  ]);
  const retention = ((ret.data ?? []) as { held: string; outstanding: string; retention_received: string; retention_first_due: string | null; retention_final_due: string | null }[])[0];
  type JobVehicle = {
    id: string; on_job_from: string; off_job_on: string | null;
    vehicle: { registration: string; make_model: string | null } | null;
    hire: { machine: string; supplier: string | null; job_id: string | null; start_date: string; actual_return: string | null; rate: string | null; rate_period: string } | null;
  };
  const allOnJob = (onJob.data ?? []) as unknown as JobVehicle[];
  const vehiclesOnJob = allOnJob.filter((v) => !v.off_job_on);
  // Hires charged by days on this job. A hire already linked to this job is costed in full, so skip it here.
  const hireShares = allOnJob.flatMap((v) => (v.hire && v.hire.job_id !== jobId ? [{ v, ...hireOnJob(v.hire, v.on_job_from, v.off_job_on, today) }] : []));
  const hireShareTotal = round2(hireShares.reduce((s, x) => s + x.cost, 0));
  const expenses = (exp.data ?? []) as { id: string; date: string; description: string; amount: string }[];
  const expensesTotal = expenses.reduce((s, e) => s + Number(e.amount), 0);

  const money = (tx.data ?? []) as Money[];
  const income = money.filter((t) => t.direction === "in").reduce((s, t) => s + Number(t.amount), 0);
  const spent = money.filter((t) => t.direction === "out" && !CALCULATED.includes(t.category));
  const labour = spent.filter((t) => LABOUR.includes(t.category)).reduce((s, t) => s + Number(t.amount), 0);
  const otherCosts = spent.filter((t) => !LABOUR.includes(t.category)).reduce((s, t) => s + Number(t.amount), 0);
  const hireList = (hires.data ?? []) as { id: string; machine: string; supplier: string | null; start_date: string; expected_return: string | null; actual_return: string | null; rate: string | null; rate_period: string }[];
  const hireTotal = hireList.reduce((s, h) => s + hireCost(h, today), 0);
  const plant = round2(hireTotal + hireShareTotal);
  // Approved expenses are already in Finances (money out) for owners/admins; managers can't see Finances, so count them here.
  const costs = round2(otherCosts + plant + labour + (isAdmin(role) ? 0 : expensesTotal));
  const value = Number(job.value ?? 0);
  const profit = round2(value - costs);
  const unpaid = (bills.data ?? []) as { id: string; supplier: string; invoice_number: string | null; amount: string; due_date: string | null }[];
  const unpaidTotal = unpaid.reduce((s, b) => s + Number(b.amount), 0);
  const members = ((team.data ?? []) as unknown as { employee: { id: string; full_name: string; job_title: string | null } | null }[]).flatMap((a) => (a.employee ? [a.employee] : []));
  const available = ((everyone.data ?? []) as { id: string; full_name: string }[]).filter((e) => !members.some((m) => m.id === e.id));
  const locked = job.status === "completed";

  const pct = (n: number) => (value > 0 ? `${Math.round((n / value) * 100)}%` : "");
  const parts = [
    { label: "Labour", amount: isAdmin(role) ? labour : 0, colour: "bg-brand-600" },
    { label: "Plant hire", amount: plant, colour: "bg-sky-500" },
    { label: isAdmin(role) ? "Materials and other" : "Expenses", amount: isAdmin(role) ? otherCosts : expensesTotal, colour: "bg-amber-400" },
  ].filter((p) => p.amount > 0);
  const rows: Row[] = [
    ...money.map((t): Row => ({
      key: t.id, date: t.date, title: t.description ?? t.category, dir: t.direction === "in" ? "in" : "out", icon: t.direction === "in" ? "in" : "out", href: `/finances/${t.id}`, amount: Number(t.amount),
      meta: [t.category, t.quantity ? `${Number(t.quantity)} ${t.unit ?? ""}`.trim() : ""].filter(Boolean).join(" · "),
    })),
    ...hireList.map((h): Row => ({ key: `h${h.id}`, date: h.start_date, title: `${h.machine} hire`, meta: `${h.supplier ? `${h.supplier} · ` : ""}${h.actual_return ? "returned" : "still on hire"}`, dir: "out", icon: "hire", href: `/machinery/${h.id}`, amount: round2(hireCost(h, today)) })),
    ...hireShares.map(({ v, days, perDay, cost }): Row => ({ key: `s${v.id}`, date: v.on_job_from, title: `${v.hire!.machine} on site`, meta: `${days} day${days === 1 ? "" : "s"} × ${formatMoney(perDay)}${v.off_job_on ? "" : " so far"}`, dir: "out", icon: "hire", amount: cost })),
    ...expenses.map((e): Row => ({ key: `e${e.id}`, date: e.date, title: e.description, meta: "Expense", dir: "out", icon: "out", amount: Number(e.amount) })),
    ...unpaid.map((b): Row => ({ key: `b${b.id}`, date: b.due_date ?? "", title: `${b.supplier}${b.invoice_number ? ` ${b.invoice_number}` : ""}`, meta: b.due_date ? `Supplier invoice · pay by ${formatDate(toDate(b.due_date))}` : "Supplier invoice", dir: "out", icon: "bill", href: `/received-invoices/${b.id}`, amount: Number(b.amount), note: "Not paid yet" })),
  ].sort((x, y) => (y.date || "9").localeCompare(x.date || "9"));

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {locked && (
        <p role="status" className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700 lg:col-span-3">
          This job is <strong>completed and locked</strong>. Its details, team and costs can&apos;t be changed. You can still record money received, mark the customer paid and add late supplier invoices.{role === "owner" ? " As the owner you can reopen it." : ""}
        </p>
      )}
      {money_ && (<>
        <section aria-label="Job money summary" className="rounded-lg border border-slate-200 bg-card p-5 lg:col-span-3">
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Figure label="Agreed value" value={formatMoney(value)} sub={value ? undefined : "Add it on the Details tab"} />
            <Figure label="Costs so far" value={formatMoney(costs)} sub={value ? `${pct(costs)} of the value` : undefined} />
            <Figure label="Profit so far" value={formatMoney(profit)} sub={value ? `${pct(profit)} margin` : undefined} tone={profit < 0 ? "red" : "green"} />
            {isAdmin(role)
              ? <Figure label="Money received" value={formatMoney(income)} sub={value ? (income >= value ? "Paid in full" : `${formatMoney(value - income)} still to come in`) : undefined} />
              : <Figure label="Money received" value="—" sub="Owners and admins only" />}
          </dl>
          {costs > 0 && (
            <div className="mt-5">
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100" role="img" aria-label={`Costs: ${parts.map((p) => `${p.label} ${formatMoney(p.amount)}`).join(", ")}`}>
                {parts.map((p) => <span key={p.label} className={p.colour} style={{ width: `${(p.amount / Math.max(costs, value || costs)) * 100}%` }} />)}
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                {parts.map((p) => <li key={p.label} className="flex items-center gap-1.5"><span className={`h-2.5 w-2.5 rounded-sm ${p.colour}`} />{p.label} <strong className="font-semibold text-slate-900">{formatMoney(p.amount)}</strong></li>)}
                {value > costs && <li className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-slate-200" />Left as profit <strong className="font-semibold text-slate-900">{formatMoney(profit)}</strong></li>}
              </ul>
            </div>
          )}
          {unpaidTotal > 0 && (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <strong>{formatMoney(unpaidTotal)}</strong> of supplier invoices on this job aren&apos;t paid yet. After paying them, profit would be <strong>{formatMoney(profit - unpaidTotal)}</strong>.
            </p>
          )}
        </section>

        {retention && (
          <section aria-label="Retention" className="rounded-lg border border-slate-200 bg-card p-5 lg:col-span-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-900">Retention</h2>
                <p className="text-sm text-slate-500">Money the customer kept back from your invoices, until the job is finished and the defects period ends.</p>
              </div>
              <RetentionLaw />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Figure label="Kept back so far" value={formatMoney(Number(retention.held))} />
              <Figure label="Received back" value={formatMoney(Number(retention.retention_received))} />
              <Figure label="Still owed to you" value={formatMoney(Number(retention.outstanding))} tone={Number(retention.outstanding) > 0 ? "red" : "green"} />
              <Figure label="Due back" value={retention.retention_first_due ? formatDate(toDate(retention.retention_first_due)) : "Not set"}
                sub={retention.retention_final_due ? `Rest ${formatDate(toDate(retention.retention_final_due))}` : "Set the dates on the Details tab to get reminders"} />
            </dl>
          </section>
        )}

        <Card title="Money in and out" subtitle={rows.length ? `${rows.length} item${rows.length === 1 ? "" : "s"}, newest first` : undefined} className="lg:col-span-2">
          {rows.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing recorded yet. Use <strong>Add to this job</strong> to record costs and payments as they happen.</p>
          ) : (
            <ul className="-mx-2 divide-y divide-slate-100">
              {rows.slice(0, 60).map((r) => {
                const body = (
                  <>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${r.dir === "in" ? "bg-emerald-50 text-emerald-700" : r.icon === "bill" ? "bg-amber-50 text-amber-700" : r.icon === "hire" ? "bg-sky-50 text-sky-700" : "bg-slate-100 text-slate-600"}`}>
                      {r.icon === "in" ? <ArrowDownLeft className="h-4 w-4" aria-hidden /> : r.icon === "hire" ? <Truck className="h-4 w-4" aria-hidden /> : r.icon === "bill" ? <FileClock className="h-4 w-4" aria-hidden /> : <ArrowUpRight className="h-4 w-4" aria-hidden />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-slate-900">{r.title}</span>
                      <span className="block truncate text-xs text-slate-500">{[r.date && r.icon !== "bill" ? formatDate(toDate(r.date)) : "", r.meta].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-right">
                      <span className={`block text-sm font-semibold tabular-nums ${r.dir === "in" ? "text-emerald-700" : "text-slate-900"}`}>{r.dir === "in" ? "+" : "−"}{formatMoney(r.amount)}</span>
                      {r.note && <span className="block text-[11px] font-medium text-amber-700">{r.note}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={r.key}>
                    {r.href ? <Link href={r.href} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">{body}</Link> : <div className="flex items-center gap-3 px-2 py-2.5">{body}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs text-slate-500">Hire costs come from the hire records and days on site, so payments marked &ldquo;Plant hire&rdquo; aren&apos;t counted twice. Unpaid supplier invoices aren&apos;t in &ldquo;Costs so far&rdquo; until they&apos;re paid.</p>
        </Card>

        <JobAddPanel jobId={jobId} customerId={job.customer_id ? String(job.customer_id) : ""} role={role} locked={locked} employees={(everyone.data ?? []) as { id: string; full_name: string }[]} />
      </>)}

      {tab === "team" && (<>
      <Card title="Team" subtitle={`${members.length} assigned`}>
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate text-slate-900">
                {m.full_name} <span className="text-slate-500">{m.job_title}</span>
              </span>
              {isStaff(role) && !locked && (
                <form action={unassignEmployee.bind(null, jobId, m.id)}>
                  <SubmitButton aria-label={`Remove ${m.full_name} from this job`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600">
                    <X className="h-4 w-4" />
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
          {members.length === 0 && <li className="text-sm text-slate-500">Nobody assigned yet.</li>}
        </ul>
        {isStaff(role) && !locked && available.length > 0 && (
          <form action={assignEmployee.bind(null, jobId)} className="mt-4 flex gap-2">
            <label className="sr-only" htmlFor="employee_id">Employee</label>
            <select id="employee_id" name="employee_id" className={`${field} min-w-0 flex-1`}>
              {available.map((e) => (
                <option key={e.id} value={e.id}>{e.full_name}</option>
              ))}
            </select>
            <button className={smallButton}><Plus className="h-4 w-4" aria-hidden />Add</button>
          </form>
        )}
      </Card>

      <Card title="Vehicles and plant" subtitle="What's on site now. Hired machines are charged by the days they're here.">
        <ul className="space-y-2">
          {vehiclesOnJob.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="min-w-0 truncate text-slate-900">
                {v.vehicle ? <>{v.vehicle.registration} <span className="text-slate-500">{v.vehicle.make_model}</span></> : <>{v.hire?.machine} <span className="text-slate-500">on hire{v.hire?.supplier ? ` from ${v.hire.supplier}` : ""}</span></>}
              </span>
              {isStaff(role) && !locked && (
                <form action={removeJobVehicle.bind(null, jobId, v.id)}>
                  <SubmitButton aria-label="Take off this job" className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
                </form>
              )}
            </li>
          ))}
          {vehiclesOnJob.length === 0 && <li className="text-sm text-slate-500">None on this job.</li>}
        </ul>
        {isStaff(role) && !locked && (
          <form action={addJobVehicle.bind(null, jobId)} className="mt-4 flex gap-2">
            <label className="sr-only" htmlFor="pick">Vehicle or machine</label>
            <select id="pick" name="pick" required className={`${field} min-w-0 flex-1`}>
              <option value="">Choose…</option>
              <optgroup label="Our vehicles">
                {((fleet.data ?? []) as { id: string; registration: string; make_model: string | null }[]).map((v) => <option key={v.id} value={`v:${v.id}`}>{v.registration}{v.make_model ? ` · ${v.make_model}` : ""}</option>)}
              </optgroup>
              <optgroup label="On hire now">
                {((onHire.data ?? []) as { id: string; machine: string; supplier: string | null }[]).map((h) => <option key={h.id} value={`h:${h.id}`}>{h.machine}{h.supplier ? ` · ${h.supplier}` : ""}</option>)}
              </optgroup>
            </select>
            <button className={smallButton}><Plus className="h-4 w-4" aria-hidden />Add</button>
          </form>
        )}
        {hireShares.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <p className="text-xs font-semibold text-slate-900">Hire cost on this job</p>
            <ul className="mt-1 space-y-1 text-xs text-slate-600">
              {hireShares.map(({ v, days, perDay, cost }) => (
                <li key={v.id} className="flex justify-between gap-2">
                  <span>{v.hire!.machine}: {days} day{days === 1 ? "" : "s"} × {formatMoney(perDay)}{v.off_job_on ? "" : " (so far)"}</span>
                  <span className="font-medium text-slate-900">{formatMoney(cost)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {locked && <p className="mt-3 text-xs text-slate-500">People and vehicles were taken off when the job was completed.</p>}
      </Card>

      {isStaff(role) && (
        <Card title="Hires charged to this job" subtitle="Hire records linked to this job. The whole hire counts as a job cost." className="lg:col-span-3">
          <ul className="divide-y divide-slate-100">
            {hireList.map((h) => (
              <li key={h.id}>
                <Link href={`/machinery/${h.id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-slate-900">{h.machine}</span>
                    <span className="block truncate text-xs text-slate-500">{h.supplier ?? "—"} · {formatMoney(hireCost(h, today))} so far</span>
                  </span>
                  {h.actual_return ? (
                    <Badge tone="grey">Returned</Badge>
                  ) : h.expected_return ? (
                    <Badge tone={URGENCY_TONE[urgency(toDate(h.expected_return), today)]}>{dueLabel(toDate(h.expected_return), today).replace("Due", "Return")}</Badge>
                  ) : (
                    <Badge tone="blue">On hire</Badge>
                  )}
                </Link>
              </li>
            ))}
            {hireList.length === 0 && <li className="py-2 text-sm text-slate-500">No plant hired for this job.</li>}
          </ul>
          <Link href={`/machinery/new?job_id=${jobId}`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-500">
            + Add plant hire for this job
          </Link>
        </Card>
      )}
      </>)}
      {tab === "safety" && <JobSafety jobId={jobId} />}
      {tab === "valuations" && (isAdmin(role) ? <JobValuations jobId={jobId} contractSum={Number(job.value ?? 0)} /> : <p className="text-sm text-slate-500 lg:col-span-3">Only owners and admins can see valuations.</p>)}
      {tab === "diary" && <SiteDiary jobId={jobId} canDelete={isStaff(role)} />}
      {tab === "documents" && <JobDocuments jobId={jobId} role={role} locked={locked} />}
    </div>
  );
}

export async function CustomerExtras({ customerId, role }: { customerId: string; role: Role }) {
  const supabase = await createClient();
  const [jobs, tx] = await Promise.all([
    supabase.from("jobs").select("id, name, status, value, start_date").eq("customer_id", customerId).order("start_date", { ascending: false, nullsFirst: false }),
    isAdmin(role)
      ? supabase.from("transactions").select("id, date, amount, description, status").eq("customer_id", customerId).eq("direction", "in").order("date", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);
  const jobList = (jobs.data ?? []) as { id: string; name: string; status: string; value: string | null }[];
  const payments = (tx.data ?? []) as { id: string; date: string; amount: string; description: string | null; status: string }[];
  const paid = payments.filter((p) => p.status === "paid").reduce((s, p) => s + Number(p.amount), 0);
  const owed = payments.filter((p) => p.status === "unpaid").reduce((s, p) => s + Number(p.amount), 0);

  const { data: cust } = isAdmin(role) ? await supabase.from("customers").select("email").eq("id", customerId).maybeSingle() : { data: null };
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {isAdmin(role) && (
        <Card title="Statement" subtitle="Every unpaid invoice for this customer, with the total owed" className="lg:col-span-2">
          <a href={`/statements/${customerId}`} className="mb-4 inline-flex items-center gap-2 rounded-md border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">Download statement (PDF)</a>
          <EmailForm action={emailStatement.bind(null, customerId)} defaultTo={(cust as { email?: string | null } | null)?.email ?? ""} label="Email statement" />
        </Card>
      )}
      <Card title="Jobs" subtitle={`${jobList.length} for this customer`}>
        <ul className="divide-y divide-slate-100">
          {jobList.map((j) => (
            <li key={j.id}>
              <Link href={`/jobs/${j.id}`} className="-mx-2 flex justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                <span className="truncate font-medium text-slate-900">{j.name}</span>
                <span className="whitespace-nowrap text-slate-500">{j.value ? formatMoney(Number(j.value)) : "—"}</span>
              </Link>
            </li>
          ))}
          {jobList.length === 0 && <li className="py-2 text-sm text-slate-500">No jobs yet.</li>}
        </ul>
        <Link href={`/jobs/new?customer_id=${customerId}`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-500">+ New job for this customer</Link>
      </Card>
      {isAdmin(role) && (
        <Card title="Payment history" subtitle={`${formatMoney(paid)} received · ${formatMoney(owed)} outstanding`}>
          <ul className="divide-y divide-slate-100">
            {payments.map((p) => (
              <li key={p.id}>
                <Link href={`/finances/${p.id}`} className="-mx-2 flex justify-between gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  <span className="truncate text-slate-900">{formatDate(toDate(p.date))} · {p.description ?? "Payment"}</span>
                  <span className="whitespace-nowrap font-medium text-slate-900">
                    {formatMoney(Number(p.amount))} {p.status === "unpaid" && <Badge tone="amber">Not paid yet</Badge>}
                  </span>
                </Link>
              </li>
            ))}
            {payments.length === 0 && <li className="py-2 text-sm text-slate-500">No payments recorded.</li>}
          </ul>
          <Link href={`/finances/new?customer_id=${customerId}`} className="mt-3 inline-block text-sm font-medium text-brand-600 hover:text-brand-500">+ Record a payment</Link>
        </Card>
      )}
    </div>
  );
}

export async function EmployeeExtras({ employee, role }: { employee: Record<string, unknown>; role: Role }) {
  const supabase = await createClient();
  const employeeId = String(employee.id);
  const { data } = await supabase.from("employee_certificates").select("id, name, kind, expires_on, path").eq("employee_id", employeeId).order("expires_on", { nullsFirst: false });
  const certs = (data ?? []) as { id: string; name: string; kind: string; expires_on: string | null; path: string | null }[];
  const today = new Date();

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card title="Worksbridge login">
        {employee.user_id ? (
          <div className="text-sm text-slate-600">
            <p><Badge tone="green">Has a login</Badge> They log in with <strong className="text-slate-900">{String(employee.email)}</strong> as <strong className="text-slate-900">{String(employee.login_role)}</strong>.</p>
            <p className="mt-1 text-xs text-slate-500">To remove access, set &ldquo;Worksbridge login&rdquo; to &ldquo;No login&rdquo; below and save.</p>
            {(role === "owner" || role === "admin") && <ResetTwoFactorButton employeeId={employeeId} />}
          </div>
        ) : !employee.email ? (
          <p className="text-sm text-slate-600"><Badge tone="amber">No login</Badge> To give them a login, add their email address below and save. A &ldquo;Send login invite&rdquo; button then appears here.</p>
        ) : role === "owner" || role === "admin" ? (
          <div className="text-sm text-slate-600">
            <p><Badge tone="amber">No login yet</Badge> We&apos;ll email <strong className="text-slate-900">{String(employee.email)}</strong> a link. They click it and choose their own password. You never see or set it.</p>
            <InviteButton employeeId={employeeId} role={employee.login_role ? String(employee.login_role) : null} />
          </div>
        ) : (
          <p className="text-sm text-slate-600"><Badge tone="amber">No login yet</Badge> Ask the business owner to send them an invite.</p>
        )}
      </Card>
      <Card title="Qualifications and training" subtitle="Cards, certificates and courses this person holds" className="lg:col-span-2">
        <ul className="divide-y divide-slate-100">
          {certs.map((c) => {
            const exp = c.expires_on ? toDate(c.expires_on) : null;
            const u = exp ? urgency(exp, today) : null;
            return (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <span className="min-w-0">
                  <span className="block font-medium text-slate-900">{c.name}</span>
                  <span className="text-xs text-slate-500">
                    {c.kind === "training" ? "Training course" : "Qualification / card"} ·{" "}
                    {exp ? `${u === "overdue" ? "Expired" : "Expires"} ${formatDate(exp)}` : "Doesn't expire"}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  {c.path && <a href={`/employee-certificates/${c.id}`} target="_blank" rel="noopener" className="text-xs font-medium text-brand-600 hover:text-brand-500">View card</a>}
                  {exp && u && (
                    <Badge tone={u === "upcoming" ? "green" : URGENCY_TONE[u]}>
                      {u === "overdue" ? dueLabel(exp, today).replace("Overdue by", "Expired") : dueLabel(exp, today).replace("Due in", "Expires in").replace("Due today", "Expires today")}
                    </Badge>
                  )}
                  {isAdmin(role) && (
                    <form action={removeCertificate.bind(null, employeeId, c.id)}>
                      <SubmitButton aria-label={`Remove ${c.name}`} title="Remove" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
                    </form>
                  )}
                </span>
              </li>
            );
          })}
          {certs.length === 0 && <li className="py-3 text-sm text-slate-500">Nothing recorded yet.</li>}
        </ul>
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <strong className="text-slate-900">Green</strong> = valid · <strong className="text-amber-600">Amber</strong> = expires within 7 days ·{" "}
          <strong className="text-red-600">Red</strong> = expired. Worksbridge reminds you before each expiry date (30, 14, 7, 3 and 1 days before, unless you change it on the Reminders page).
        </p>
        {isAdmin(role) && <CertificateForm employeeId={employeeId} firstName={String(employee.full_name).split(" ")[0]} />}
      </Card>
    </div>
  );
}

export async function KitExtras({ kit, role }: { kit: Record<string, unknown>; role: Role }) {
  const supabase = await createClient();
  const kitId = String(kit.id);
  const { data } = await supabase.from("kit_inspections").select("id, inspected_on, inspected_by, result, notes").eq("kit_id", kitId).order("inspected_on", { ascending: false }).order("created_at", { ascending: false });
  const rows = (data ?? []) as { id: string; inspected_on: string; inspected_by: string | null; result: string; notes: string | null }[];
  const next = kit.next_inspection ? toDate(String(kit.next_inspection)) : null;
  const today = new Date();
  const u = next ? urgency(next, today) : null;

  return (
    <Card title="Inspection history" subtitle="Every inspection on this item, newest first. Keep it as your record for audits and site checks.">
      <p className="mb-3 text-sm text-slate-600">
        Next inspection:{" "}
        {next && u ? <Badge tone={u === "upcoming" ? "green" : URGENCY_TONE[u]}>{formatDate(next)} · {dueLabel(next, today)}</Badge> : <span className="text-slate-500">add the first inspection below</span>}
      </p>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li key={r.id} className="flex items-start justify-between gap-3 py-3 text-sm">
            <span className="min-w-0">
              <span className="flex flex-wrap items-center gap-2 font-medium text-slate-900">
                {formatDate(toDate(r.inspected_on))}
                <Badge tone={r.result === "pass" ? "green" : "red"}>{r.result === "pass" ? "Passed" : "Failed"}</Badge>
              </span>
              {r.inspected_by && <span className="block text-xs text-slate-500">By {r.inspected_by}</span>}
              {r.notes && <span className="mt-1 block whitespace-pre-line text-slate-600">{r.notes}</span>}
            </span>
            {isAdmin(role) && (
              <form action={removeKitInspection.bind(null, kitId, r.id)}>
                <SubmitButton aria-label={`Remove inspection on ${r.inspected_on}`} title="Remove (added by mistake)" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
              </form>
            )}
          </li>
        ))}
        {rows.length === 0 && <li className="py-3 text-sm text-slate-500">No inspections recorded yet.</li>}
      </ul>
      {isStaff(role) && (
        <form action={addKitInspection.bind(null, kitId)} className="mt-5 grid gap-4 border-t border-slate-100 pt-5 sm:grid-cols-2">
          <p className="text-sm font-semibold text-slate-900 sm:col-span-2">Add an inspection</p>
          <label className="block text-sm font-medium text-slate-700">
            Date inspected
            <input name="inspected_on" type="date" required defaultValue={new Date().toISOString().slice(0, 10)} className={`${field} mt-1 block w-full`} />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Inspected by
            <input name="inspected_by" maxLength={200} placeholder="Competent person or company" className={`${field} mt-1 block w-full`} />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium text-slate-700">Result</legend>
            <div className="mt-1 grid gap-2 sm:grid-cols-2">
              <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-mint">
                <input type="radio" name="result" value="pass" defaultChecked className="mt-0.5" />
                <span className="font-medium text-slate-900">Passed: OK to use</span>
              </label>
              <label className="flex cursor-pointer gap-2 rounded-lg border border-slate-200 p-3 text-sm has-[:checked]:border-red-400 has-[:checked]:bg-red-50">
                <input type="radio" name="result" value="fail" className="mt-0.5" />
                <span className="font-medium text-slate-900">Failed: take out of use</span>
              </label>
            </div>
          </fieldset>
          <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
            Notes
            <textarea name="notes" rows={2} maxLength={2000} placeholder="e.g. Webbing fine, stitching fine, buckle replaced" className={`${field} mt-1 block w-full`} />
          </label>
          <div className="sm:col-span-2">
            <SubmitButton className={smallButton}><Plus className="h-4 w-4" aria-hidden />Add inspection</SubmitButton>
            <p className="mt-2 text-xs text-slate-500">Next inspection date and status update automatically.</p>
          </div>
        </form>
      )}
    </Card>
  );
}

const label = "block text-sm font-medium text-slate-700";
const input = `${field} mt-1 block w-full`;
const today = () => new Date().toISOString().slice(0, 10);
const optionsOf = (section: SectionKey, name: string) => (RESOURCES[section] as Resource).fields.find((f) => f.name === name)?.options ?? [];

/** Everything you add to a job, from the job page. Each form saves into its own section. */
function JobAddPanel({ jobId, customerId, role, locked, employees }: { jobId: string; customerId: string; role: Role; locked: boolean; employees: { id: string; full_name: string }[] }) {
  const add = (section: string) => addToJob.bind(null, jobId, section);
  const item = "group rounded-lg border border-slate-200 px-3 py-2.5 open:border-brand-500 open:bg-mint/40";
  const summary = "flex cursor-pointer list-none items-center gap-3 text-sm font-semibold text-slate-900 [&::-webkit-details-marker]:hidden";
  const icon = "flex h-8 w-8 shrink-0 items-center justify-center rounded-full";
  return (
    <Card title="Add to this job" subtitle="Choose an item, complete it and save. It is filed in the right place and linked to this job.">
      <div className="space-y-2">
        {isAdmin(role) && !locked && (
          <details name="job-add" className={item}>
            <summary className={summary}><span className={`${icon} bg-slate-100 text-slate-700`}><Receipt className="h-4 w-4" aria-hidden /></span><span>A cost<span className="block text-xs font-normal text-slate-500">Materials, wages, fuel, accommodation</span></span></summary>
            <JobAddForm action={add("finances")} submitLabel="Add cost">
              <input type="hidden" name="direction" value="out" /><input type="hidden" name="status" value="paid" />
              <label className={label}>Type of cost<select name="category" required defaultValue="Materials" className={input}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
              <label className={label}>What was bought<input name="description" required maxLength={200} placeholder="e.g. MOT type 1, B&B, diesel" className={input} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className={label}>How much<input name="quantity" inputMode="decimal" placeholder="e.g. 10" className={input} /></label>
                <label className={label}>Unit<select name="unit" defaultValue="" className={input}><option value="">—</option>{UNITS.map((u) => <option key={u}>{u}</option>)}</select></label>
              </div>
              <label className={label}>Total cost (£)<input name="amount" inputMode="decimal" required className={input} /></label>
              <label className={label}>Date<input name="date" type="date" required defaultValue={today()} className={input} /></label>
            </JobAddForm>
          </details>
        )}
        {isAdmin(role) && (
          <details name="job-add" className={item}>
            <summary className={summary}><span className={`${icon} bg-emerald-50 text-emerald-700`}><HandCoins className="h-4 w-4" aria-hidden /></span><span>Money received<span className="block text-xs font-normal text-slate-500">A payment from the customer</span></span></summary>
            <JobAddForm action={add("finances")} submitLabel="Add payment">
              <input type="hidden" name="direction" value="in" /><input type="hidden" name="status" value="paid" />
              <input type="hidden" name="category" value="Customer payment" /><input type="hidden" name="customer_id" value={customerId} />
              <label className={label}>Amount (£)<input name="amount" inputMode="decimal" required className={input} /></label>
              <label className={label}>Date received<input name="date" type="date" required defaultValue={today()} className={input} /></label>
              <label className={`${label} sm:col-span-2`}>Reference <span className="font-normal text-slate-500">(optional)</span><input name="reference" maxLength={100} placeholder="e.g. invoice number or bank ref" className={input} /></label>
            </JobAddForm>
          </details>
        )}
        {isAdmin(role) && (
          <details name="job-add" className={item}>
            <summary className={summary}><span className={`${icon} bg-amber-50 text-amber-700`}><FileClock className="h-4 w-4" aria-hidden /></span><span>Supplier invoice<span className="block text-xs font-normal text-slate-500">A bill you&apos;ve been sent to pay</span></span></summary>
            <JobAddForm action={add("received-invoices")} submitLabel="Add received invoice">
              <input type="hidden" name="status" value="unpaid" />
              <label className={label}>Who sent it<input name="supplier" required maxLength={200} placeholder="e.g. Travis Perkins" className={input} /></label>
              <label className={label}>Their invoice number<input name="invoice_number" maxLength={200} className={input} /></label>
              <label className={label}>Total to pay, inc VAT (£)<input name="amount" inputMode="decimal" required className={input} /></label>
              <label className={label}>Of which VAT (£)<input name="vat" inputMode="decimal" className={input} /></label>
              <label className={label}>Invoice date<input name="invoice_date" type="date" required defaultValue={today()} className={input} /></label>
              <label className={label}>Pay by<input name="due_date" type="date" className={input} /></label>
              <label className={label}>Category<select name="category" required defaultValue="Materials" className={input}>{EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            </JobAddForm>
          </details>
        )}
        {!locked && (
          <details name="job-add" className={item}>
            <summary className={summary}><span className={`${icon} bg-sky-50 text-sky-700`}><Wallet className="h-4 w-4" aria-hidden /></span><span>Expense<span className="block text-xs font-normal text-slate-500">Something a worker paid for</span></span></summary>
            <JobAddForm action={add("expenses")} submitLabel="Add expense">
              <input type="hidden" name="status" value="approved" />
              <label className={label}>What was it for<input name="description" required maxLength={200} placeholder="e.g. Diesel for the dumper" className={input} /></label>
              <label className={label}>Category<select name="category" required className={input}>{optionsOf("expenses", "category").map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
              <label className={label}>Total paid, inc VAT (£)<input name="amount" inputMode="decimal" required className={input} /></label>
              <label className={label}>Date<input name="date" type="date" required defaultValue={today()} className={input} /></label>
              <label className={label}>Who spent it<select name="employee_id" className={input}><option value="">—</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</select></label>
              <label className={label}>Paid with<select name="paid_with" required className={input}>{optionsOf("expenses", "paid_with").map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
            </JobAddForm>
          </details>
        )}
      </div>
    </Card>
  );
}

async function JobDocuments({ jobId, role, locked }: { jobId: string; role: Role; locked: boolean }) {
  const { data } = await (await createClient()).from("job_documents").select("id, name, size_bytes, created_at").eq("job_id", jobId).order("created_at", { ascending: false });
  const docs = (data ?? []) as { id: string; name: string; size_bytes: number; created_at: string }[];
  return (
    <Card title="Documents" subtitle="RAMS, drawings, permits and site photos. Everyone working on this job can open them." className="lg:col-span-3">
      {docs.length === 0 ? <p className="text-sm text-slate-500">No documents yet.</p> : (
        <ul className="divide-y divide-slate-100">
          {docs.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <a href={`/documents/${d.id}${/\.(jpe?g|png|webp)$/i.test(d.name) ? "?view" : ""}`} target="_blank" rel="noopener" className="flex min-w-0 items-center gap-3">
                {/\.(jpe?g|png|webp)$/i.test(d.name) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={`/documents/${d.id}?view`} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg bg-slate-100 object-cover" />
                )}
                <span className="min-w-0">
                <span className="block truncate font-medium text-brand-600 hover:text-brand-500">{d.name}</span>
                <span className="text-xs text-slate-500">{(d.size_bytes / 1024 / 1024).toFixed(1)} MB · added {formatDate(new Date(d.created_at))}</span>
                </span>
              </a>
              {isStaff(role) && (
                <form action={deleteJobDocument.bind(null, jobId, d.id)}>
                  <SubmitButton aria-label={`Remove ${d.name}`} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"><X className="h-4 w-4" /></SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {isStaff(role) && !locked && <div className="mt-5 space-y-5 border-t border-slate-100 pt-5"><TakePhoto jobId={jobId} /><UploadDocument jobId={jobId} /></div>}
    </Card>
  );
}

function Figure({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: "red" | "green" }) {
  return (
    <div>
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className={`mt-1 text-2xl font-semibold tabular-nums ${tone === "red" ? "text-red-600" : tone === "green" ? "text-brand-600" : "text-slate-900"}`}>{value}</dd>
      {sub && <dd className="text-xs text-slate-500">{sub}</dd>}
    </div>
  );
}
