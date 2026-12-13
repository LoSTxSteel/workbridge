import { NextResponse } from "next/server";
import { documentPdf } from "@/lib/documentPdf";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";

// Download a quote or invoice as a PDF. The database only returns it to owners/admins of the same business.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await getCurrentMember();
  if (!isUuid(id) || !me?.member?.business) return new NextResponse("Not found", { status: 404 });
  const pdf = await documentPdf(await createClient(), id, me.member.business.id);
  if (!pdf) return new NextResponse("Not found", { status: 404 });
  return new NextResponse(pdf.bytes as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${pdf.filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
