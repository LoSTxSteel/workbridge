// The numbers an accountant looks for first, worked out from the month's records.
// VAT figures follow the standard scheme on the invoice (accrual) basis; the pack says so.

type Num = number | string | null | undefined;
export type PackInvoice = { net: Num; vat: Num; total: Num; labour: Num; cis_deduction: Num; reverse_charge: boolean };
export type PackPurchase = { amount: Num; vat: Num }; // amount includes VAT
export type PackPay = { gross: Num; tax: Num; ni: Num; pension: Num; other_deductions: Num; net: Num };
export type PackCis = { amount: number; materials: number; deduction: number };

const n = (v: Num) => Number(v ?? 0) || 0;
const r2 = (x: number) => Math.round(x * 100) / 100;
const sum = <T,>(xs: T[], f: (x: T) => number) => r2(xs.reduce((s, x) => s + f(x), 0));

export function packSummary(d: { invoices: PackInvoice[]; bills: PackPurchase[]; expenses: PackPurchase[]; pay: PackPay[]; cis: PackCis[]; received: { amount: Num }[]; billsPaid: PackPurchase[] }) {
  const std = d.invoices.filter((i) => !i.reverse_charge);
  const rc = d.invoices.filter((i) => i.reverse_charge);
  const net = (p: PackPurchase) => n(p.amount) - n(p.vat);
  const sales = { standardNet: sum(std, (i) => n(i.net)), reverseChargeNet: sum(rc, (i) => n(i.net)), vat: sum(std, (i) => n(i.vat)), total: sum(d.invoices, (i) => n(i.total)), cisSuffered: sum(d.invoices, (i) => n(i.cis_deduction)) };
  const purchases = { billsNet: sum(d.bills, net), billsVat: sum(d.bills, (b) => n(b.vat)), expensesNet: sum(d.expenses, net), expensesVat: sum(d.expenses, (e) => n(e.vat)) };
  return {
    sales,
    purchases,
    vat: {
      box1: sales.vat,
      box4: r2(purchases.billsVat + purchases.expensesVat),
      box6: r2(sales.standardNet + sales.reverseChargeNet), // reverse charge sales: net value still goes in box 6, no VAT in box 1
      box7: r2(purchases.billsNet + purchases.expensesNet),
    },
    cis: { gross: sum(d.cis, (c) => c.amount), materials: sum(d.cis, (c) => c.materials), deducted: sum(d.cis, (c) => c.deduction) },
    pay: { gross: sum(d.pay, (p) => n(p.gross)), tax: sum(d.pay, (p) => n(p.tax)), ni: sum(d.pay, (p) => n(p.ni)), pension: sum(d.pay, (p) => n(p.pension)), other: sum(d.pay, (p) => n(p.other_deductions)), net: sum(d.pay, (p) => n(p.net)) },
    cash: { received: sum(d.received, (r) => n(r.amount)), billsPaid: sum(d.billsPaid, (b) => n(b.amount)) },
  };
}

/** Whole days from due date to today (0 if not yet due). */
export const daysOverdue = (due: string | null, today: string) => (due && due < today ? Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000) : 0);
