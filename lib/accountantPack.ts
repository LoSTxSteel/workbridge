// One Excel file a month for the accountant, laid out the way they work: summary and VAT guide first,
// then sales (and money received), CIS deducted from you, purchases, CIS paid to subcontractors, pay,
// and who owes what. Runs as the logged-in owner/admin, so the database only returns their own business's rows.
import { buildXlsx, type Sheet } from "./xlsx";
import { cisMonth } from "./cis";
import { daysOverdue, packSummary } from "./packSummary";
import { createClient } from "./supabase/server";
import { loadCisPayments, summarise } from "@/app/(app)/cis/data";

const r2 = (n: number) => Math.round(n * 100) / 100;
const num = (v: unknown) => Number(v ?? 0) || 0;
const STATUS: Record<string, string> = { sent: "Sent", paid: "Paid", unpaid: "Not paid", submitted: "Waiting for approval", approved: "Approved", rejected: "Rejected", paid_back: "Paid back" };
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
const status = (s: unknown) => STATUS[String(s)] ?? String(s ?? "");

/** month = YYYY-MM. Calendar month for everything except CIS, which uses the tax month ending on the 5th of the next month. */
export async function accountantPack(businessName: string, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("bad month");
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const cisTax = cisMonth(`${month}-15`);
  const supabase = await createClient();
  const [inv, docs, customers, bills, expenses, pay, staff, received, billsPaid, owedToYou, youOwe, cisRows] = await Promise.all([
    supabase.from("document_totals").select("id, kind, number, issue_date, due_date, customer_id, net, vat, total, labour, cis_deduction, retention, amount_due, paid, balance, status").in("kind", ["invoice", "credit_note"]).not("status", "in", "(draft,void)").gte("issue_date", start).lte("issue_date", end).order("issue_date"),
    supabase.from("documents").select("id, number, reverse_charge, cis_rate, customer_id").in("kind", ["invoice", "credit_note"]),
    supabase.from("customers").select("id, company_name"),
    supabase.from("bills").select("supplier, invoice_number, invoice_date, due_date, category, amount, vat, status, paid_date, job:jobs(name)").eq("archived", false).gte("invoice_date", start).lte("invoice_date", end).order("invoice_date"),
    supabase.from("expenses").select("date, description, category, supplier, amount, vat, paid_with, status, employee:employees(full_name), job:jobs(name)").eq("archived", false).neq("status", "rejected").gte("date", start).lte("date", end).order("date"),
    supabase.from("pay_records").select("employee_id, paid_on, period, gross, tax, ni, pension, other_deductions, net, method").gte("paid_on", start).lte("paid_on", end).order("paid_on"),
    supabase.from("employees").select("id, full_name"),
    supabase.from("document_payments").select("document_id, amount, paid_on, method").gte("paid_on", start).lte("paid_on", end).order("paid_on"),
    supabase.from("bills").select("supplier, invoice_number, amount, vat, paid_date").gte("paid_date", start).lte("paid_date", end).order("paid_date"),
    supabase.from("document_totals").select("number, customer_id, issue_date, due_date, total, balance").eq("kind", "invoice").gt("balance", 0).not("status", "in", "(draft,void)").order("due_date"),
    supabase.from("bills").select("supplier, invoice_number, invoice_date, due_date, amount").eq("status", "unpaid").eq("archived", false).order("due_date"),
    loadCisPayments(cisTax.start, cisTax.end),
  ]);

  const doc = new Map((docs.data ?? []).map((d) => [d.id, d]));
  const cust = new Map((customers.data ?? []).map((c) => [c.id, c.company_name]));
  const who = new Map((staff.data ?? []).map((e) => [e.id, e.full_name]));
  const name = (r: unknown) => (r as { name?: string; full_name?: string } | null)?.name ?? (r as { full_name?: string } | null)?.full_name ?? "";
  // Credit notes count as negative sales in the month they're issued, so sales, VAT and CIS all come down.
  const neg = (i: Record<string, unknown>) => i.kind !== "credit_note" ? i : { ...i, net: -num(i.net), vat: -num(i.vat), total: -num(i.total), labour: -num(i.labour), cis_deduction: -num(i.cis_deduction), retention: -num(i.retention), amount_due: -num(i.amount_due), paid: 0, balance: 0 };
  const invoices = (inv.data ?? []).map((i) => ({ ...(neg(i) as typeof i), reverse_charge: Boolean(doc.get(i.id)?.reverse_charge), cis_rate: doc.get(i.id)?.cis_rate ?? null }));
  const billRows = bills.data ?? [], expRows = expenses.data ?? [], payRows = pay.data ?? [];
  const s = packSummary({ invoices, bills: billRows, expenses: expRows, pay: payRows, cis: cisRows, received: received.data ?? [], billsPaid: billsPaid.data ?? [] });
  const period = `${businessName} · ${start} to ${end}`;

  // Customers who took CIS off your invoices this month: what you can claim back.
  const suffered = new Map<string, { customer: string; invoices: number; labour: number; deducted: number }>();
  for (const i of invoices.filter((x) => num(x.cis_deduction) !== 0)) { // credit notes are negative
    const c = cust.get(i.customer_id) ?? "Unknown customer";
    const row = suffered.get(c) ?? { customer: c, invoices: 0, labour: 0, deducted: 0 };
    row.invoices++; row.labour = r2(row.labour + num(i.labour)); row.deducted = r2(row.deducted + num(i.cis_deduction));
    suffered.set(c, row);
  }

  const sheets: Sheet[] = [
    {
      name: "Summary", title: `Accountant pack: ${new Date(`${start}T00:00:00`).toLocaleDateString("en-GB", { month: "long", year: "numeric" })}`, subtitle: `${period} · made ${today} in Worksbridge`,
      columns: [{ header: "Figure" }, { header: "Amount", kind: "money" }, { header: "Notes" }],
      rows: [
        ["SALES (by invoice date, drafts and cancelled left out)", null, null],
        ["Net sales, standard VAT", s.sales.standardNet, many(invoices.filter((i) => !i.reverse_charge).length, "invoice")],
        ["Net sales, domestic reverse charge", s.sales.reverseChargeNet, `${many(invoices.filter((i) => i.reverse_charge).length, "invoice")}. No VAT charged: the customer accounts for it`],
        ["VAT charged on sales", s.sales.vat, null],
        ["Total invoiced", s.sales.total, null],
        ["Retention kept back by customers", r2(invoices.reduce((t, i) => t + num(i.retention), 0)), "Still yours: due back later, as the contract says"],
        ["CIS deducted from you by customers", s.sales.cisSuffered, "Claim back: Ltd via the EPS against PAYE; sole traders via Self Assessment. See 'CIS deducted from you'"],
        ["", null, null],
        ["PURCHASES (by invoice or receipt date)", null, null],
        ["Supplier bills, net", s.purchases.billsNet, many(billRows.length, "bill")],
        ["VAT on supplier bills", s.purchases.billsVat, null],
        ["Expenses, net", s.purchases.expensesNet, many(expRows.length, "receipt")],
        ["VAT on expenses", s.purchases.expensesVat, null],
        ["", null, null],
        ["VAT RETURN GUIDE (standard scheme, invoice basis)", null, "A guide for your accountant, not a filed return"],
        ["Box 1: VAT due on sales", s.vat.box1, "Plus VAT on any purchases where YOU applied the reverse charge (not marked in Worksbridge)"],
        ["Box 4: VAT reclaimed on purchases", s.vat.box4, "Plus the same reverse-charge VAT, if any"],
        ["Box 6: Total sales excluding VAT", s.vat.box6, "Includes reverse charge sales"],
        ["Box 7: Total purchases excluding VAT", s.vat.box7, "Bills and receipts only. Subcontractor payments on the CIS sheets aren't included: your accountant adds them"],
        ["", null, null],
        [`CIS: SUBCONTRACTORS YOU PAID (tax month ${cisTax.start} to ${cisTax.end})`, null, `Monthly return due ${cisTax.returnDue}`],
        ["Total paid, excluding VAT", s.cis.gross, many(summarise(cisRows).length, "subcontractor")],
        ["Materials", s.cis.materials, null],
        ["CIS deducted, to pay to HMRC", s.cis.deducted, "Paid with your PAYE by the 22nd (electronic)"],
        ["", null, null],
        ["STAFF PAY", null, null],
        ["Gross pay", s.pay.gross, many(payRows.length, "payment")],
        ["Income tax deducted", s.pay.tax, null],
        ["Employee NI", s.pay.ni, "Employer NI isn't recorded in Worksbridge: it comes from your payroll"],
        ["Employee pension", s.pay.pension, null],
        ["Take-home pay", s.pay.net, null],
        ["", null, null],
        ["MONEY IN AND OUT (by payment date)", null, null],
        ["Payments received from customers", s.cash.received, "For cash accounting VAT, use this and the payment dates"],
        ["Supplier bills paid", s.cash.billsPaid, null],
        ["", null, null],
        [`OUTSTANDING ON ${today}`, null, null],
        ["Owed to you (unpaid invoices)", r2((owedToYou.data ?? []).reduce((t, x) => t + num(x.balance), 0)), `${many((owedToYou.data ?? []).length, "invoice")}. See 'Owed to you'`],
        ["You owe (unpaid supplier bills)", r2((youOwe.data ?? []).reduce((t, x) => t + num(x.amount), 0)), `${many((youOwe.data ?? []).length, "bill")}. See 'You owe'`],
      ],
    },
    {
      name: "Sales invoices", title: "Sales invoices", subtitle: period, totals: true,
      columns: [{ header: "Invoice no." }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Customer" }, { header: "VAT treatment" }, { header: "Net", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Total", kind: "money" }, { header: "CIS rate" }, { header: "Labour (for CIS)", kind: "money" }, { header: "CIS deducted", kind: "money" }, { header: "Retention held", kind: "money" }, { header: "Amount due", kind: "money" }, { header: "Paid so far", kind: "money" }, { header: "Still owed", kind: "money" }, { header: "Status" }],
      rows: invoices.map((i) => [i.number, i.issue_date, i.due_date, cust.get(i.customer_id) ?? "", i.reverse_charge ? "Domestic reverse charge" : "Standard", i.net, i.vat, i.total, i.cis_rate ? `${i.cis_rate}%` : "", num(i.labour) || null, num(i.cis_deduction) || null, num(i.retention) || null, i.amount_due, i.paid, i.balance, status(i.status)]),
    },
    {
      name: "Payments received", title: "Payments received from customers", subtitle: period, totals: true,
      columns: [{ header: "Date", kind: "date" }, { header: "Invoice no." }, { header: "Customer" }, { header: "Amount", kind: "money" }, { header: "How paid" }],
      rows: (received.data ?? []).map((p) => { const d = doc.get(p.document_id); return [p.paid_on, d?.number ?? "", cust.get(d?.customer_id ?? "") ?? "", p.amount, p.method]; }),
    },
    {
      name: "CIS deducted from you", title: "CIS deducted from you by customers", subtitle: `${period} · keep each customer's payment and deduction statement as proof`, totals: true,
      columns: [{ header: "Customer (contractor)" }, { header: "Invoices", kind: "number" }, { header: "Labour invoiced", kind: "money" }, { header: "CIS deducted", kind: "money" }],
      rows: [...suffered.values()].map((r) => [r.customer, r.invoices, r.labour, r.deducted]),
    },
    {
      name: "Supplier bills", title: "Supplier bills", subtitle: period, totals: true,
      columns: [{ header: "Supplier" }, { header: "Their invoice no." }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Category" }, { header: "Job" }, { header: "Net", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Total", kind: "money" }, { header: "Status" }, { header: "Paid on", kind: "date" }],
      rows: billRows.map((b) => [b.supplier, b.invoice_number, b.invoice_date, b.due_date, b.category, name(b.job), r2(num(b.amount) - num(b.vat)), num(b.vat) || null, b.amount, status(b.status), b.paid_date]),
    },
    {
      name: "Expenses", title: "Expenses (receipts)", subtitle: period, totals: true,
      columns: [{ header: "Date", kind: "date" }, { header: "What for" }, { header: "Category" }, { header: "Where from" }, { header: "Job" }, { header: "Net", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Total", kind: "money" }, { header: "Paid with" }, { header: "Spent by" }, { header: "Status" }],
      rows: expRows.map((e) => [e.date, e.description, e.category, e.supplier, name(e.job), r2(num(e.amount) - num(e.vat)), num(e.vat) || null, e.amount, e.paid_with, name(e.employee), status(e.status)]),
    },
    {
      name: "CIS subcontractors", title: "CIS: subcontractors paid (for the monthly return)", subtitle: `${businessName} · tax month ${cisTax.start} to ${cisTax.end} · return due ${cisTax.returnDue}`, totals: true,
      columns: [{ header: "Subcontractor" }, { header: "UTR" }, { header: "Total paid, excl. VAT", kind: "money" }, { header: "Materials", kind: "money" }, { header: "Labour", kind: "money" }, { header: "CIS deducted", kind: "money" }, { header: "Paid to them", kind: "money" }],
      rows: summarise(cisRows).map((c) => [c.name, c.utr, c.gross, c.materials, r2(c.gross - c.materials), c.deduction, r2(c.gross - c.deduction)]),
    },
    {
      name: "CIS payments", title: "CIS: every payment", subtitle: `${businessName} · tax month ${cisTax.start} to ${cisTax.end}`, totals: true,
      columns: [{ header: "Date", kind: "date" }, { header: "Subcontractor" }, { header: "UTR" }, { header: "Their invoice" }, { header: "Total, excl. VAT", kind: "money" }, { header: "Materials", kind: "money" }, { header: "Labour", kind: "money" }, { header: "CIS deducted", kind: "money" }, { header: "Paid to them", kind: "money" }],
      rows: cisRows.map((c) => [c.date, c.name, c.utr, c.reference, c.amount, c.materials, r2(c.amount - c.materials), c.deduction, r2(c.amount - c.deduction)]),
    },
    {
      name: "Staff pay", title: "Staff pay", subtitle: `${period} · employee deductions only; employer NI and pension come from your payroll`, totals: true,
      columns: [{ header: "Employee" }, { header: "Paid on", kind: "date" }, { header: "Period" }, { header: "Gross", kind: "money" }, { header: "Income tax", kind: "money" }, { header: "Employee NI", kind: "money" }, { header: "Pension", kind: "money" }, { header: "Other deductions", kind: "money" }, { header: "Take-home", kind: "money" }, { header: "How paid" }],
      rows: payRows.map((p) => [who.get(p.employee_id) ?? "", p.paid_on, p.period, p.gross, p.tax, p.ni, p.pension, p.other_deductions, p.net, p.method]),
    },
    {
      name: "Owed to you", title: `Owed to you on ${today}`, subtitle: `${businessName} · every unpaid invoice, oldest due first`, totals: true,
      columns: [{ header: "Invoice no." }, { header: "Customer" }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Days overdue" }, { header: "Total", kind: "money" }, { header: "Still owed", kind: "money" }],
      rows: (owedToYou.data ?? []).map((i) => [i.number, cust.get(i.customer_id) ?? "", i.issue_date, i.due_date, String(daysOverdue(i.due_date, today) || ""), i.total, i.balance]),
    },
    {
      name: "You owe", title: `You owe on ${today}`, subtitle: `${businessName} · every unpaid supplier bill, oldest due first`, totals: true,
      columns: [{ header: "Supplier" }, { header: "Their invoice no." }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Days overdue" }, { header: "Amount", kind: "money" }],
      rows: (youOwe.data ?? []).map((b) => [b.supplier, b.invoice_number, b.invoice_date, b.due_date, String(daysOverdue(b.due_date, today) || ""), b.amount]),
    },
  ];
  return { bytes: buildXlsx(sheets), filename: `accountant-pack-${month}.xlsx` };
}

/** Last full calendar month, as YYYY-MM. */
export function lastMonth(today = new Date()) {
  return new Date(Date.UTC(today.getFullYear(), today.getMonth() - 1, 1)).toISOString().slice(0, 7);
}
