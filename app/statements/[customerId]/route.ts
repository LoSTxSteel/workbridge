import { NextResponse } from "next/server";
import { statementData, statementPdf } from "@/lib/statementPdf";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

// Download a customer statement. The database only returns invoices to owners/admins of the same business.
export async function GET(_: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!isUuid(customerId) || !me?.member?.business || (role !== "owner" && role !== "admin")) return new NextResponse("Not found", { status: 404 });
  const s = await statementData(await createClient(), customerId, me.member.business.id);
  if (!s) return new NextResponse("Not found", { status: 404 });
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
  const name = s.customer.company_name.replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 40) || "customer";
  return new NextResponse((await statementPdf(s, today)) as unknown as BodyInit, {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Statement ${name} ${today}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
