// Server-side checks for form input. Never trust the browser: every value is re-checked here,
// and the database checks lengths, links and permissions again.
import type { Field } from "./resources";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONEY = /^\d{1,10}(\.\d{1,2})?$/;

export type Row = Record<string, string | number | boolean | null>;

export function isUuid(v: string) {
  return UUID.test(v);
}

function validDate(v: string) {
  if (!DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** Returns the cleaned row, or the first problem found. */
export function validate(fields: Field[], get: (name: string) => string | null): { row: Row } | { error: string } {
  const row: Row = {};
  for (const f of fields) {
    const raw = (get(f.name) ?? "").trim();
    if (f.type === "checkbox") {
      row[f.name] = raw === "on" || raw === "true";
      continue;
    }
    if (!raw) {
      if (f.required) return { error: `${f.label} is required.` };
      row[f.name] = null;
      continue;
    }
    const max = f.type === "textarea" ? 5000 : 200;
    if (raw.length > max) return { error: `${f.label} is too long (maximum ${max} characters).` };

    if (f.pattern) {
      const v = raw.replace(/\s/g, "");
      if (!new RegExp(f.pattern.re).test(v)) return { error: `${f.label}: ${f.pattern.message}` };
      row[f.name] = v;
      continue;
    }
    switch (f.type) {
      case "email":
        if (!EMAIL.test(raw)) return { error: `${f.label} isn't a valid email address.` };
        row[f.name] = raw.toLowerCase();
        break;
      case "date":
        if (!validDate(raw)) return { error: `${f.label} isn't a valid date.` };
        row[f.name] = raw;
        break;
      case "money": {
        const clean = raw.replace(/[£,\s]/g, "");
        if (!MONEY.test(clean)) return { error: `${f.label} must be an amount like 1250 or 1250.50.` };
        row[f.name] = clean;
        break;
      }
      case "number":
        if (!/^\d{1,9}(\.\d{1,3})?$/.test(raw)) return { error: `${f.label} must be a number like 10 or 2.5.` };
        row[f.name] = Number(raw);
        break;
      case "select":
        if (!f.options?.some((o) => o.value === raw)) return { error: `Please choose a valid ${f.label.toLowerCase()}.` };
        row[f.name] = raw;
        break;
      case "ref":
        if (!isUuid(raw)) return { error: `Please choose a valid ${f.label.toLowerCase()}.` };
        row[f.name] = raw; // the database refuses links to another business's records
        break;
      default:
        row[f.name] = raw;
    }
  }
  return { row };
}
