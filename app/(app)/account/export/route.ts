import { NextResponse } from "next/server";
import { buildXlsx, XLSX_TYPE } from "@/lib/xlsx";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

const TABLES = [
  "businesses", "members", "customers", "jobs", "job_assignments", "employees", "employee_certificates", "hires", "transactions",
  "vehicles", "renewals", "expenses", "reminder_settings", "notifications", "documents", "document_lines", "document_payments",
  "bills", "kit", "kit_inspections", "plant", "plant_certificates", "certificate_emails", "pay_records", "bank_access_log", "leave_requests", "job_vehicles", "job_documents", "job_diary", "rota_entries", "rota_settings",
  "accidents", "safety_docs", "safety_signoffs", "toolbox_talks", "toolbox_attendees", "support_actions", "audit_log",
];

// UK GDPR data portability: owners and admins can download everything stored for their business.
// Row Level Security means each table only returns this business's rows.
export async function GET() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new NextResponse("Not found", { status: 404 });
  const supabase = await createClient();
  const results = await Promise.all(TABLES.map((t) => supabase.from(t).select("*").limit(100000)));
  // One sheet per kind of record, every column, as an Excel workbook anyone can open.
  const cellOf = (v: unknown) => (v === null || v === undefined ? null : typeof v === "object" ? JSON.stringify(v) : v);
  const bytes = buildXlsx(TABLES.map((t, i) => {
    const rows = (results[i].data ?? []) as Record<string, unknown>[];
    const cols = rows.length ? Object.keys(rows[0]) : ["(none)"];
    const pretty = t.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    return { name: pretty, title: `${pretty}: ${me!.member!.business!.name}`, subtitle: `Exported ${new Date().toISOString().slice(0, 10)} · ${rows.length} rows`, columns: cols.map((header) => ({ header })), rows: rows.map((r) => cols.map((c) => cellOf(r[c]))) };
  }));
  return new NextResponse(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="worksbridge-export-${new Date().toISOString().slice(0, 10)}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
