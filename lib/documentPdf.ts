import type { SupabaseClient } from "@supabase/supabase-js";
import { formatDate } from "@/lib/dates";
import { buildPdf } from "@/lib/pdf";
import { adminClient } from "@/lib/supabase/admin";

const local = (v: string) => new Date(`${v.slice(0, 10)}T00:00:00`);

/** Loads a quote/invoice and builds its PDF. RLS only returns it to owners/admins of the same business. */
export async function documentPdf(supabase: SupabaseClient, id: string, businessId: string) {
  const [docQ, linesQ, totQ, bizQ] = await Promise.all([
    supabase.from("documents").select("kind, number, status, issue_date, due_date, notes, po_number, credit_for, reverse_charge, cis_rate, retention_rate, customer:customers(company_name, contact_name, address, email), job:jobs(name, site_address)").eq("id", id).maybeSingle(),
    supabase.from("document_lines").select("description, quantity, unit_price, vat_rate, is_labour").eq("document_id", id).order("position"),
    supabase.from("document_totals").select("paid, total, balance, credited").eq("id", id).maybeSingle(),
    supabase.from("businesses").select("name, address, phone, email, vat_number, company_number, bank_details, logo_path").eq("id", businessId).maybeSingle(),
  ]);
  const doc = docQ.data as unknown as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!doc || !bizQ.data) return null;
  const logoPath = (bizQ.data as { logo_path?: string | null }).logo_path;
  const file = logoPath ? (await adminClient()?.storage.from("job-documents").download(logoPath))?.data : null;
  const logo = file ? { bytes: new Uint8Array(await file.arrayBuffer()), png: logoPath!.endsWith(".png") } : null;
  const creditFor = doc.credit_for ? (await supabase.from("documents").select("number").eq("id", doc.credit_for).maybeSingle()).data?.number ?? null : null;
  const bytes = await buildPdf({
    kind: doc.kind,
    creditFor,
    credited: Number(totQ.data?.credited ?? 0),
    number: doc.number,
    status: doc.status,
    issueDate: formatDate(local(doc.issue_date)),
    dueDate: doc.due_date ? formatDate(local(doc.due_date)) : null,
    business: bizQ.data as never,
    customer: doc.customer ?? { company_name: "—" },
    jobName: doc.job?.name,
    siteAddress: doc.job?.site_address,
    poNumber: doc.po_number,
    logo,
    lines: ((linesQ.data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({ description: String(l.description), quantity: Number(l.quantity), unit_price: Number(l.unit_price), vat_rate: Number(l.vat_rate), is_labour: l.is_labour === true })),
    paid: Number(totQ.data?.paid ?? 0),
    notes: doc.notes,
    reverseCharge: doc.reverse_charge === true,
    cisRate: doc.kind !== "quote" && doc.cis_rate != null ? Number(doc.cis_rate) : null,
    retentionRate: doc.kind !== "quote" && doc.retention_rate != null ? Number(doc.retention_rate) : null,
  });
  return {
    bytes,
    filename: `${String(doc.number).replace(/[^A-Z0-9-]/gi, "")}.pdf`,
    kind: doc.kind as "quote" | "invoice" | "credit_note",
    number: String(doc.number),
    status: String(doc.status),
    dueDate: doc.due_date ? formatDate(local(doc.due_date)) : null,
    total: Number(totQ.data?.total ?? 0),
    balance: Number(totQ.data?.balance ?? 0),
    customer: doc.customer as { company_name: string; contact_name: string | null; email: string | null } | null,
    business: bizQ.data as { name: string; email: string | null; phone: string | null },
  };
}
