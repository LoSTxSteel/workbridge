import { NextResponse, type NextRequest } from "next/server";
import { buildXlsx, XLSX_TYPE, type Sheet } from "@/lib/xlsx";
import { formatDate } from "@/lib/dates";
import { iso, loadReportData, readRange } from "@/lib/reportData";
import { jobProfit } from "@/lib/reports";
import { getCurrentMember } from "@/lib/supabase/server";
import { billingState } from "@/lib/plans";

// Excel downloads for owners and admins. The database also limits the data to their own business.
const STATUS: Record<string, string> = { planned: "Planned", in_progress: "In progress", on_hold: "On hold", completed: "Completed", cancelled: "Cancelled" };

export async function GET(request: NextRequest) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new NextResponse("Not found", { status: 404 });
  if (!billingState(me!.member!.business!).hasDocuments) return new NextResponse("Excel reports are on the Professional plan.", { status: 403 });
  const sp = Object.fromEntries(request.nextUrl.searchParams);
  const { range } = readRange({ period: "custom", from: sp.from, to: sp.to });
  const d = await loadReportData(range);
  const type = sp.type;
  const period = `${me?.member?.business?.name ?? "Worksbridge"} · ${formatDate(range.from)} to ${formatDate(range.to)}`;
  let sheet: Sheet;
  if (type === "jobs") {
    sheet = {
      name: "Profit by job", title: "Profit by job", subtitle: `${me?.member?.business?.name ?? "Worksbridge"} · whole life of each current job`, totals: true,
      columns: [{ header: "Job" }, { header: "Customer" }, { header: "Status" }, { header: "Value", kind: "money" }, { header: "Labour", kind: "money" }, { header: "Plant hire", kind: "money" }, { header: "Other costs", kind: "money" }, { header: "Total costs", kind: "money" }, { header: "Profit", kind: "money" }, { header: "Margin", kind: "percent" }, { header: "Invoiced", kind: "money" }, { header: "Received", kind: "money" }],
      rows: jobProfit(d.jobs, d.jobTx, d.hires, d.invoices, new Date()).map((j) => [j.name, j.customer, STATUS[j.status] ?? j.status, j.value, j.labour, j.hire, j.other, j.costs, j.profit, j.margin, j.invoiced, j.received]),
    };
  } else if (type === "transactions") {
    sheet = {
      name: "Money in and out", title: "Money in and out", subtitle: period, totals: true,
      columns: [{ header: "Date", kind: "date" }, { header: "Type" }, { header: "Category" }, { header: "Description" }, { header: "Money in", kind: "money" }, { header: "Money out", kind: "money" }, { header: "Status" }, { header: "Customer" }, { header: "Supplier" }, { header: "Job" }, { header: "Reference" }],
      rows: d.periodTx.map((t) => [t.date, t.direction === "in" ? "Money in" : "Money out", t.category, t.description, t.direction === "in" ? t.amount : null, t.direction === "out" ? t.amount : null, t.status === "paid" ? "Paid" : "Not paid yet", t.customer?.company_name, t.supplier, t.job?.name, t.reference]),
    };
  } else {
    return new NextResponse("Unknown report", { status: 400 });
  }
  return new NextResponse(buildXlsx([sheet]) as unknown as BodyInit, {
    headers: {
      "Content-Type": XLSX_TYPE,
      "Content-Disposition": `attachment; filename="worksbridge-${type}-${iso(range.from)}-to-${iso(range.to)}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
