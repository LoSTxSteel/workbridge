import { NextResponse, type NextRequest } from "next/server";
import { XLSX_TYPE } from "@/lib/xlsx";
import { accountantPack, lastMonth } from "@/lib/accountantPack";
import { getCurrentMember } from "@/lib/supabase/server";
import { billingState } from "@/lib/plans";

// The month's accountant pack as an Excel download. Owners and admins on Professional or above.
export async function GET(request: NextRequest) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new NextResponse("Not found", { status: 404 });
  if (!billingState(me!.member!.business!).hasDocuments) return new NextResponse("The accountant pack is on the Professional plan.", { status: 403 });
  const month = request.nextUrl.searchParams.get("month") ?? lastMonth();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return new NextResponse("Choose a month", { status: 400 });
  const { bytes, filename } = await accountantPack(me!.member!.business!.name, month);
  return new NextResponse(bytes as unknown as BodyInit, {
    headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" },
  });
}
