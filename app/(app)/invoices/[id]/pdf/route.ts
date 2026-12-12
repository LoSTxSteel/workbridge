import { NextResponse } from "next/server";
import { formatDate } from "@/lib/dates";
import { buildPdf } from "@/lib/pdf";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

const local = (v: string) => new Date(`${v.slice(0, 10)}T00:00:00`);

// Download a quote or invoice as a PDF. The database only returns it to owners/admins of the same business.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentMember();
  if (!isUuid(id) || !me?.member?.business) return new NextResponse("Not found", { status: 404 });
  const supabase = await createClient();
  const [docQ, linesQ, totQ, bizQ] = await Promise.all([
    supabase.from("documents").select("kind, number, status, issue_date, due_date, notes, reverse_charge, customer:customers(company_name, contact_name, address, email), job:jobs(name)").eq("id", id).maybeSingle(),
    supabase.from("document_lines").select("description, quantity, unit_price, vat_rate").eq("document_id", id).order("position"),
    supabase.from("document_totals").select("paid").eq("id", id).maybeSingle(),
    supabase.from("businesses").select("name, address, phone, email, vat_number, company_number, bank_details").eq("id", me.member.business.id).maybeSingle(),
  ]);
  const doc = docQ.data as unknown as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!doc || !bizQ.data) return new NextResponse("Not found", { status: 404 });

  const bytes = await buildPdf({
    kind: doc.kind,
    number: doc.number,
    status: doc.status,
    issueDate: formatDate(local(doc.issue_date)),
    dueDate: doc.due_date ? formatDate(local(doc.due_date)) : null,
    business: bizQ.data as never,
    customer: doc.customer ?? { company_name: "—" },
    jobName: doc.job?.name,
    lines: ((linesQ.data ?? []) as unknown as Record<string, unknown>[]).map((l) => ({ description: String(l.description), quantity: Number(l.quantity), unit_price: Number(l.unit_price), vat_rate: Number(l.vat_rate) })),
    paid: Number(totQ.data?.paid ?? 0),
    notes: doc.notes,
    reverseCharge: doc.reverse_charge === true,
  });
  return new NextResponse(bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${String(doc.number).replace(/[^A-Z0-9-]/gi, "")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
