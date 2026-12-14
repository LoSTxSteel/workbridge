import { buildXlsx, XLSX_TYPE } from "@/lib/xlsx";
import { IMPORTABLE, importFields } from "@/lib/importer";
import { RESOURCES, type Field, type SectionKey } from "@/lib/resources";

// Example values so people can see the format each column wants.
const EXAMPLE: Record<string, string> = {
  company_name: "Acme Groundworks Ltd", contact_name: "Jo Smith", phone: "07700 900123", email: "jo@example.co.uk", address: "1 High Street, Leeds, LS1 1AA",
  full_name: "Sam Taylor", job_title: "Plant operator", employment_status: "Employed",
  name: "New driveway", customer_id: "Acme Groundworks Ltd", site_address: "22 Oak Lane, Leeds", status: "Planned", value: "12500",
  registration: "AB12 CDE", make_model: "Ford Transit Custom", machine: "8T excavator", machine_type: "Excavator", supplier: "Plant Hire Ltd",
  reference: "HIRE-1042", job_id: "New driveway", rate: "180", rate_period: "Day", category: "Business insurance", provider: "Insurer Ltd",
  direction: "Money out", amount: "45.20", description: "Diesel",
};

function example(f: Field, section: SectionKey): string {
  if (section === "finances" && f.name === "category") return "Fuel";
  if (section === "finances" && f.name === "status") return "Paid";
  if (section === "expenses") {
    const ex: Record<string, string> = { category: "Fuel", status: "Submitted", paid_with: "Company card or account", vat: "7.53", supplier: "Shell", employee_id: "Sam Taylor" };
    if (f.name in ex) return ex[f.name];
  }
  if (f.type === "date") return f.required || f.list ? "31/01/2026" : "";
  return EXAMPLE[f.name] ?? "";
}

export async function GET(_: Request, { params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!IMPORTABLE.includes(section as SectionKey)) return new Response("Not found", { status: 404 });
  const fields = importFields(RESOURCES[section as SectionKey]);
  // No title rows: the column names must be row 1 so the file can be filled in and uploaded straight back.
  const bytes = buildXlsx([{ name: RESOURCES[section as SectionKey].title, columns: fields.map((f) => ({ header: f.label })), rows: [fields.map((f) => example(f, section as SectionKey))] }]);
  return new Response(bytes as unknown as BodyInit, {
    headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="worksbridge-${section}-template.xlsx"` },
  });
}
