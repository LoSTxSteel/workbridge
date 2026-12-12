// Turns a spreadsheet (CSV file or cells pasted from Excel) into rows ready to save.
// Forgiving on the way in (column names, UK dates, £ signs, "Yes"/"No"), strict on the way out:
// every row still goes through validate() and the database's own permission checks.
import { RESOURCES, type Field, type Resource, type SectionKey } from "./resources";
import { validate, type Row } from "./validate";

export const IMPORTABLE: SectionKey[] = ["customers", "employees", "jobs", "vehicles", "machinery", "renewals", "finances", "expenses"];
export const MAX_ROWS = 2000;

/** Fields people can import. Logins are never imported: each person must be invited on purpose. */
export function importFields(r: Resource): Field[] {
  return r.fields.filter((f) => f.name !== "login_role");
}

// Other names people (and Sage, Xero, QuickBooks exports) use for the same column.
const ALIASES: Record<string, string[]> = {
  company_name: ["company", "business", "business name", "customer", "customer name", "name", "account name", "contact", "display name", "organisation"],
  contact_name: ["contact", "contact person", "main contact", "first name", "person"],
  phone: ["telephone", "tel", "phone number", "mobile", "mobile number", "mobile phone", "contact number", "phone 1", "telephone 1"],
  email: ["email address", "e-mail", "e-mail address", "email 1"],
  address: ["street", "address line 1", "address 1", "postal address", "billing address", "full address", "site address"],
  full_name: ["name", "employee", "employee name", "full name", "worker", "operative"],
  job_title: ["role", "position", "trade", "title"],
  employment_status: ["status", "employment", "type", "employment type"],
  start_date: ["start", "started", "date started", "hire start", "from"],
  name: ["job", "job name", "project", "project name", "what", "item", "description"],
  customer_id: ["customer", "client", "customer name", "client name"],
  site_address: ["site", "address", "location", "site location"],
  due_date: ["due", "due by", "completion", "expected completion", "end date", "expiry", "expires", "expiry date", "renewal date", "renewal"],
  value: ["job value", "price", "contract value", "amount", "total"],
  registration: ["reg", "vehicle reg", "registration number", "reg number", "number plate", "vrm"],
  make_model: ["vehicle", "make", "model", "make & model", "make and model"],
  mot_due: ["mot", "mot expiry", "mot date"],
  insurance_due: ["insurance", "insurance expiry", "insurance renewal"],
  tax_due: ["tax", "road tax", "ved", "tax expiry"],
  service_due: ["service", "next service"],
  machine: ["machinery", "machine", "plant", "equipment", "item"],
  machine_type: ["type", "machine type", "category"],
  supplier: ["hire company", "supplier", "vendor", "payee", "hirer"],
  reference: ["ref", "hire ref", "reference", "invoice number", "invoice no", "number"],
  job_id: ["job", "job name", "project", "site"],
  expected_return: ["return", "return date", "off hire", "off-hire date"],
  actual_return: ["returned", "date returned", "off hired"],
  rate: ["hire rate", "rate", "price"],
  rate_period: ["per", "period", "rate period"],
  provider: ["supplier", "company", "insurer"],
  category: ["category", "type", "account", "nominal"],
  date: ["date", "transaction date", "paid on"],
  direction: ["money in or out", "in/out", "type"],
  amount: ["amount", "total", "value", "gross", "net amount"],
  description: ["description", "details", "memo", "narrative"],
  status: ["status", "paid?", "payment status"],
  cis_status: ["cis", "cis status", "cis rate", "deduction rate"],
  utr: ["utr", "utr number", "tax reference", "unique taxpayer reference"],
  vat: ["vat", "vat amount", "tax"],
  paid_with: ["paid with", "payment method", "paid by"],
  employee_id: ["who", "employee", "spent by", "staff"],
  notes: ["note", "comments", "comment", "remarks", "other"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Reads CSV, or tab-separated cells copied out of Excel/Google Sheets. Handles quotes, commas and line breaks inside cells. */
export function parseTable(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const sep = count("\t") > 0 && count("\t") >= count(",") ? "\t" : count(";") > count(",") ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === "") quoted = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}

/** For each field, which spreadsheet column holds it (or -1). Exact field labels win, then known aliases. */
export function matchColumns(headers: string[], fields: Field[]): Record<string, number> {
  const h = headers.map(norm);
  const used = new Set<number>();
  const out: Record<string, number> = {};
  const take = (f: Field, names: string[]) => {
    if (out[f.name] >= 0) return;
    const i = h.findIndex((x, idx) => !used.has(idx) && names.includes(x));
    if (i >= 0) { out[f.name] = i; used.add(i); }
  };
  for (const f of fields) out[f.name] = -1;
  for (const f of fields) take(f, [norm(f.label), norm(f.name)]); // exact names first, so they can't be stolen by an alias
  for (const f of fields) take(f, (ALIASES[f.name] ?? []).map(norm));
  return out;
}

/** UK-first date reading: 31/01/2026, 31-1-26, 2026-01-31, 31 Jan 2026, or an Excel day number. Returns YYYY-MM-DD or null. */
export function toIsoDate(raw: string): string | null {
  const s = raw.trim();
  const pad = (n: number) => String(n).padStart(2, "0");
  const make = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d ? `${y}-${pad(m)}-${pad(d)}` : null;
  };
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
  if (m) return make(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?: .*)?$/);
  if (m) return make(+m[3], +m[2], +m[1]); // day first, as in the UK
  m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[ -]([a-z]{3})[a-z]*[ -,]*(\d{2}|\d{4})$/i);
  if (m) {
    const month = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"].indexOf(m[2].toLowerCase()) + 1;
    return month ? make(+m[3], month, +m[1]) : null;
  }
  if (/^\d{5}$/.test(s)) { // Excel stores dates as days since 30 Dec 1899
    const dt = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
    return dt.toISOString().slice(0, 10);
  }
  return null;
}

// Everyday words for the same choice.
const SYNONYMS: Record<string, string> = {
  "self employed": "subcontractor", contractor: "subcontractor", sub: "subcontractor", cis: "subcontractor", paye: "employed", staff: "employed", employee: "employed",
  "money in": "in", income: "in", received: "in", "money out": "out", expense: "out", spent: "out", cost: "out",
  "not paid": "unpaid", outstanding: "unpaid", owed: "unpaid", live: "in progress", ongoing: "in progress", started: "in progress", done: "completed", finished: "completed",
  hour: "hourly", weekly: "week", "20": "registered", "30": "unregistered", "0": "gross",
};

const YES = ["yes", "y", "true", "1", "paid", "x", "✓"];

/** Turns one spreadsheet cell into what the form would have sent, so validate() can check it the normal way. */
function cellToForm(f: Field, raw: string, refs: Map<string, string> | undefined): { value: string } | { error: string } {
  const v = raw.trim();
  if (!v) return { value: "" };
  switch (f.type) {
    case "date": {
      const d = toIsoDate(v);
      return d ? { value: d } : { error: `${f.label} "${v}" isn't a date we recognise. Use a format like 31/01/2026.` };
    }
    case "money": {
      const clean = v.replace(/[£$€,\s]/g, "").replace(/^\((.*)\)$/, "$1").replace(/^-/, ""); // (120.00) and -120 both mean 120 out
      return { value: clean };
    }
    case "checkbox":
      return { value: YES.includes(v.toLowerCase()) ? "true" : "false" };
    case "select": {
      const n = SYNONYMS[norm(v)] ?? norm(v);
      const hit = f.options?.find((o) => norm(o.value) === n || norm(o.label) === n)
        ?? f.options?.find((o) => o.value && (norm(o.label).startsWith(n) || n.startsWith(norm(o.value))));
      if (hit) return { value: hit.value };
      if (f.name === "status" && f.options?.some((o) => o.value === "paid")) return { value: YES.includes(v.toLowerCase()) ? "paid" : "unpaid" };
      const choices = (f.options ?? []).filter((o) => o.value).map((o) => o.label).join(", ");
      return { error: `${f.label} "${v}" isn't one of: ${choices}.` };
    }
    case "ref": {
      const id = refs?.get(norm(v));
      if (id) return { value: id };
      const target = RESOURCES[f.ref!];
      return { error: `${f.label} "${v}" isn't in your ${target.title.toLowerCase()} yet. Import or add ${target.title.toLowerCase()} first, or leave this cell empty.` };
    }
    default:
      return { value: v };
  }
}

export type Prepared = {
  headers: string[];
  mapping: Record<string, number>;
  ignored: string[]; // spreadsheet columns we didn't use
  missingRequired: string[]; // required fields with no matching column
  good: { line: number; row: Row }[];
  bad: { line: number; error: string }[];
  duplicates: { line: number; title: string }[];
};

/**
 * Works out what would be imported. `refs` maps a linked section (e.g. customers) to name → id for names already saved.
 * `existing` holds the names already saved in this section, so running the same file twice doesn't add everything again.
 */
export function prepareImport(section: SectionKey, text: string, refs: Partial<Record<SectionKey, Map<string, string>>>, existing: Set<string>): Prepared | { error: string } {
  const r = RESOURCES[section] as Resource;
  const fields = importFields(r);
  const table = parseTable(text);
  if (table.length < 2) return { error: "We need a header row (column names) and at least one row of data. Check you copied the column names too." };
  if (table.length - 1 > MAX_ROWS) return { error: `That's ${table.length - 1} rows. Please import up to ${MAX_ROWS} at a time (split the file into parts).` };
  const [headers, ...data] = table;
  const mapping = matchColumns(headers, fields);
  const usedCols = new Set(Object.values(mapping));
  const ignored = headers.filter((h, i) => h && !usedCols.has(i));
  const filledLater = section === "finances" ? ["direction", "category"] : []; // worked out from the amount below
  const missingRequired = fields.filter((f) => f.required && mapping[f.name] < 0 && !defaultFor(f) && !filledLater.includes(f.name)).map((f) => f.label);
  const out: Prepared = { headers, mapping, ignored, missingRequired, good: [], bad: [], duplicates: [] };
  if (missingRequired.length) return out;

  const seen = new Set<string>();
  data.forEach((cells, i) => {
    const line = i + 2; // spreadsheet row number, counting the header as row 1
    const form: Record<string, string> = {};
    for (const f of fields) {
      const col = mapping[f.name];
      const raw = col >= 0 ? (cells[col] ?? "") : "";
      const res = cellToForm(f, raw, f.ref ? refs[f.ref] : undefined);
      if ("error" in res) { out.bad.push({ line, error: res.error }); return; }
      form[f.name] = res.value || (col < 0 || !raw ? defaultFor(f) : "");
    }
    // Money in/out: a negative or bracketed amount means money out when the sheet has no in/out column.
    if (section === "finances") {
      if (!form.direction) form.direction = /^\s*(-|\()/.test(cells[mapping.amount] ?? "") ? "out" : "in";
      if (!form.category) form.category = form.direction === "out" ? "Other costs" : "Other income";
    }
    const result = validate(fields, (n) => form[n] ?? null);
    if ("error" in result) { out.bad.push({ line, error: result.error }); return; }
    const title = norm(String(result.row[r.titleField] ?? ""));
    if (section !== "finances" && title && (existing.has(title) || seen.has(title))) {
      out.duplicates.push({ line, title: String(result.row[r.titleField]) });
      return;
    }
    seen.add(title);
    out.good.push({ line, row: result.row });
  });
  return out;
}

/** Sensible values for required columns a spreadsheet often won't have. */
function defaultFor(f: Field): string {
  const d: Record<string, string> = {
    status: f.options?.some((o) => o.value === "planned") ? "planned" : f.options?.some((o) => o.value === "paid") ? "paid" : f.options?.some((o) => o.value === "submitted") ? "submitted" : "",
    paid_with: "company",
    employment_status: "employed",
    rate_period: "day",
    category: f.options?.some((o) => o.value === "Other") ? "Other" : "",
    direction: "",
  };
  return d[f.name] ?? "";
}

export { norm as normaliseName };
