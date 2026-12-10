import { NextResponse } from "next/server";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

const TABLES = [
  "businesses", "members", "customers", "jobs", "job_assignments", "employees", "employee_certificates", "hires", "transactions",
  "time_entries", "vehicles", "renewals", "reminder_settings", "notifications", "documents", "document_lines", "document_payments", "audit_log",
];

// UK GDPR data portability: owners and admins can download everything stored for their business.
// Row Level Security means each table only returns this business's rows.
export async function GET() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new NextResponse("Not found", { status: 404 });
  const supabase = await createClient();
  const results = await Promise.all(TABLES.map((t) => supabase.from(t).select("*").limit(100000)));
  const data = Object.fromEntries(TABLES.map((t, i) => [t, results[i].data ?? []]));
  const body = JSON.stringify({ exported_at: new Date().toISOString(), business: me!.member!.business!.name, ...data }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="workbridge-export-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
