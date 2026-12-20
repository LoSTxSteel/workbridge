// Past pay from another payroll system (a payroll summary or payslip export from Sage, BrightPay, Xero, QuickBooks or a spreadsheet).
// One row per payment. All rows must be readable or nothing is saved.
import { normaliseName, parseTable, toIsoDate } from "./importer";

export type PayImportRow = { employee_id: string; paid_on: string; gross: number; tax: number; ni: number; pension: number; other_deductions: number; period: string | null };

const COLUMNS: Record<string, string[]> = {
  name: ["employee", "employee name", "name", "full name", "worker", "staff"],
  first: ["first name", "forename"],
  last: ["last name", "surname"],
  paid_on: ["date", "pay date", "payment date", "paid on", "date paid", "process date"],
  gross: ["gross", "gross pay", "total gross", "gross pay total", "total pay", "gross for tax"],
  tax: ["tax", "paye", "paye tax", "income tax", "tax deducted"],
  ni: ["ni", "nic", "employee ni", "ees ni", "national insurance", "employee nic", "ni employee"],
  pension: ["pension", "employee pension", "ees pension", "pension employee"],
  other_deductions: ["other", "other deductions", "deductions", "student loan", "attachments"],
  period: ["period", "pay period", "tax period", "week", "month"],
};

const money = (s: string | undefined) => {
  const t = (s ?? "").replace(/[£,\s]/g, "").replace(/^\((.*)\)$/, "$1");
  if (!t || t === "-") return 0;
  const n = Number(t);
  return Number.isFinite(n) ? Math.round(Math.abs(n) * 100) / 100 : NaN; // some exports show deductions as negatives
};

/** people: normalised full name → employee id. Returns rows to save, or the problems to fix (row numbers as in the spreadsheet). */
export function preparePayImport(text: string, people: Map<string, string>): { rows: PayImportRow[] } | { errors: string[] } {
  const table = parseTable(text);
  if (table.length < 2) return { errors: ["Add a header row and at least one payment."] };
  const head = table[0].map(normaliseName);
  const col = (k: string) => head.findIndex((h) => COLUMNS[k].includes(h));
  const c = Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, col(k)]));
  const missing = [c.name < 0 && c.last < 0 && "employee name", c.paid_on < 0 && "pay date", c.gross < 0 && "gross pay"].filter(Boolean);
  if (missing.length) return { errors: [`We couldn't find a column for: ${missing.join(", ")}.`] };
  const rows: PayImportRow[] = [];
  const errors: string[] = [];
  table.slice(1).forEach((r, i) => {
    const line = i + 2;
    const who = c.name >= 0 ? r[c.name] : `${r[c.first] ?? ""} ${r[c.last] ?? ""}`;
    if (/^(total|totals|grand total)$/i.test((who ?? "").trim())) return; // summary lines at the bottom
    const employee_id = people.get(normaliseName(who ?? ""));
    const paid_on = toIsoDate(r[c.paid_on] ?? "");
    const v = { gross: money(r[c.gross]), tax: money(r[c.tax]), ni: money(r[c.ni]), pension: money(r[c.pension]), other_deductions: money(r[c.other_deductions]) };
    if (!employee_id) return void errors.push(`Row ${line}: no staff member called "${who?.trim()}". Add them under Employees first, or fix the spelling.`);
    if (!paid_on) return void errors.push(`Row ${line}: can't read the date "${r[c.paid_on] ?? ""}".`);
    if (Object.values(v).some(Number.isNaN) || !v.gross) return void errors.push(`Row ${line}: check the amounts.`);
    if (v.tax + v.ni + v.pension + v.other_deductions > v.gross) return void errors.push(`Row ${line}: deductions are more than the gross pay.`);
    rows.push({ employee_id, paid_on, ...v, period: c.period >= 0 ? (r[c.period] || "").slice(0, 50) || null : null });
  });
  if (errors.length) return { errors: errors.slice(0, 20) };
  if (!rows.length) return { errors: ["No payments found in that file."] };
  return { rows };
}
