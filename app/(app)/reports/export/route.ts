import { NextResponse, type NextRequest } from "next/server";
import { toCsv } from "@/lib/csv";
import { iso, loadReportData, readRange } from "@/lib/reportData";
import { jobProfit, labourByEmployee } from "@/lib/reports";
import { getCurrentMember } from "@/lib/supabase/server";

// CSV downloads for owners and admins. The database also limits the data to their own business.
export async function GET(request: NextRequest) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new NextResponse("Not found", { status: 404 });
  const sp = Object.fromEntries(request.nextUrl.searchParams);
  const { range } = readRange({ period: "custom", from: sp.from, to: sp.to });
  const d = await loadReportData(range);
  const type = sp.type;
  let csv: string;
  if (type === "jobs") {
    csv = toCsv(
      ["Job", "Customer", "Status", "Value", "Labour", "Hire", "Other costs", "Total costs", "Profit", "Margin %", "Invoiced", "Received"],
      jobProfit(d.jobs, d.jobTx, d.hires, d.time, d.invoices, new Date()).map((j) => [j.name, j.customer, j.status, j.value, j.labour, j.hire, j.other, j.costs, j.profit, j.margin, j.invoiced, j.received]),
    );
  } else if (type === "labour") {
    csv = toCsv(["Employee", "Hours", "Entries", "Labour cost"], labourByEmployee(d.periodTime).map((l) => [l.name, l.hours, l.entries, l.cost]));
  } else if (type === "transactions") {
    csv = toCsv(
      ["Date", "Type", "Category", "Description", "Amount", "Status", "Customer", "Supplier", "Job", "Reference"],
      d.periodTx.map((t) => [t.date, t.direction === "in" ? "Money in" : "Money out", t.category, t.description, t.amount, t.status, t.customer?.company_name, t.supplier, t.job?.name, t.reference]),
    );
  } else {
    return new NextResponse("Unknown report", { status: 400 });
  }
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="workbridge-${type}-${iso(range.from)}-to-${iso(range.to)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
