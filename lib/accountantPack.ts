// One Excel file a month for the accountant: sales invoices, supplier bills, expenses, CIS and pay, with a summary first.
// Runs as the logged-in owner/admin, so the database only returns their own business's rows.
import { buildXlsx, type Sheet } from "./xlsx";
import { cisMonth } from "./cis";
import { createClient } from "./supabase/server";
import { loadCisPayments, summarise } from "@/app/(app)/cis/data";

const r2 = (n: number) => Math.round(n * 100) / 100;
const sum = (xs: unknown[]) => r2(xs.reduce<number>((s, x) => s + Number(x ?? 0), 0));
const yes = (b: unknown) => (b ? "Yes" : "No");

/** month = YYYY-MM. Calendar month for everything except CIS, which uses the tax month ending 5th of the next month. */
export async function accountantPack(businessName: string, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error("bad month");
  const [y, m] = month.split("-").map(Number);
  const start = `${month}-01`;
  const end = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const cis = cisMonth(`${month}-15`);
  const supabase = await createClient();
  const [inv, docs, customers, bills, expenses, pay, staff, cisRows] = await Promise.all([
    supabase.from("document_totals").select("id, number, issue_date, due_date, customer_id, net, vat, total, cis_deduction, amount_due, paid, balance, status").eq("kind", "invoice").gte("issue_date", start).lte("issue_date", end).order("issue_date"),
    supabase.from("documents").select("id, reverse_charge").eq("kind", "invoice").gte("issue_date", start).lte("issue_date", end),
    supabase.from("customers").select("id, company_name"),
    supabase.from("bills").select("supplier, invoice_number, invoice_date, due_date, category, amount, vat, status, paid_date").gte("invoice_date", start).lte("invoice_date", end).order("invoice_date"),
    supabase.from("expenses").select("date, description, category, supplier, amount, vat, paid_with, status").gte("date", start).lte("date", end).order("date"),
    supabase.from("pay_records").select("employee_id, paid_on, period, gross, tax, ni, pension, other_deductions, net").gte("paid_on", start).lte("paid_on", end).order("paid_on"),
    supabase.from("employees").select("id, full_name"),
    loadCisPayments(cis.start, cis.end),
  ]);
  const rc = new Map((docs.data ?? []).map((d) => [d.id, d.reverse_charge]));
  const cust = new Map((customers.data ?? []).map((c) => [c.id, c.company_name]));
  const who = new Map((staff.data ?? []).map((e) => [e.id, e.full_name]));
  const invoices = inv.data ?? [], billRows = bills.data ?? [], expRows = expenses.data ?? [], payRows = pay.data ?? [];
  const subtitle = `${businessName} · ${start} to ${end}`;

  const sheets: Sheet[] = [
    {
      name: "Summary", title: `Accountant pack: ${month}`, subtitle,
      columns: [{ header: "What" }, { header: "Amount", kind: "money" }, { header: "Count", kind: "number" }],
      rows: [
        ["Sales invoices: net", sum(invoices.map((i) => i.net)), invoices.length],
        ["Sales invoices: VAT", sum(invoices.map((i) => i.vat)), null],
        ["CIS deducted by your customers", sum(invoices.map((i) => i.cis_deduction)), null],
        ["Supplier bills", sum(billRows.map((b) => b.amount)), billRows.length],
        ["Expenses", sum(expRows.map((e) => e.amount)), expRows.length],
        [`CIS held back from subcontractors (${cis.start} to ${cis.end})`, sum(cisRows.map((c) => c.deduction)), cisRows.length],
        ["Gross pay", sum(payRows.map((p) => p.gross)), payRows.length],
      ],
    },
    {
      name: "Sales invoices", title: "Sales invoices", subtitle, totals: true,
      columns: [{ header: "Number" }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Customer" }, { header: "Net", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Total", kind: "money" }, { header: "Reverse charge" }, { header: "CIS deducted", kind: "money" }, { header: "Amount due", kind: "money" }, { header: "Paid", kind: "money" }, { header: "Still owed", kind: "money" }, { header: "Status" }],
      rows: invoices.map((i) => [i.number, i.issue_date, i.due_date, cust.get(i.customer_id) ?? "", i.net, i.vat, i.total, yes(rc.get(i.id)), i.cis_deduction, i.amount_due, i.paid, i.balance, i.status]),
    },
    {
      name: "Supplier bills", title: "Supplier bills", subtitle, totals: true,
      columns: [{ header: "Supplier" }, { header: "Invoice no." }, { header: "Date", kind: "date" }, { header: "Due", kind: "date" }, { header: "Category" }, { header: "Amount", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Status" }, { header: "Paid on", kind: "date" }],
      rows: billRows.map((b) => [b.supplier, b.invoice_number, b.invoice_date, b.due_date, b.category, b.amount, b.vat, b.status, b.paid_date]),
    },
    {
      name: "Expenses", title: "Expenses", subtitle, totals: true,
      columns: [{ header: "Date", kind: "date" }, { header: "What for" }, { header: "Category" }, { header: "Supplier" }, { header: "Amount", kind: "money" }, { header: "VAT", kind: "money" }, { header: "Paid with" }, { header: "Status" }],
      rows: expRows.map((e) => [e.date, e.description, e.category, e.supplier, e.amount, e.vat, e.paid_with, e.status]),
    },
    {
      name: "CIS", title: "CIS: subcontractors paid", subtitle: `${businessName} · tax month ${cis.start} to ${cis.end}`, totals: true,
      columns: [{ header: "Subcontractor" }, { header: "UTR" }, { header: "Total paid (excl. VAT)", kind: "money" }, { header: "Materials", kind: "money" }, { header: "Labour", kind: "money" }, { header: "Tax held back", kind: "money" }, { header: "Paid to them", kind: "money" }],
      rows: summarise(cisRows).map((s) => [s.name, s.utr, s.gross, s.materials, r2(s.gross - s.materials), s.deduction, r2(s.gross - s.deduction)]),
    },
    {
      name: "Pay", title: "Staff pay", subtitle, totals: true,
      columns: [{ header: "Employee" }, { header: "Paid on", kind: "date" }, { header: "Period" }, { header: "Gross", kind: "money" }, { header: "Tax", kind: "money" }, { header: "NI", kind: "money" }, { header: "Pension", kind: "money" }, { header: "Other", kind: "money" }, { header: "Net", kind: "money" }],
      rows: payRows.map((p) => [who.get(p.employee_id) ?? "", p.paid_on, p.period, p.gross, p.tax, p.ni, p.pension, p.other_deductions, p.net]),
    },
  ];
  return { bytes: buildXlsx(sheets), filename: `accountant-pack-${month}.xlsx` };
}

/** Last full calendar month, as YYYY-MM. */
export function lastMonth(today = new Date()) {
  const d = new Date(Date.UTC(today.getFullYear(), today.getMonth() - 1, 1));
  return d.toISOString().slice(0, 7);
}
