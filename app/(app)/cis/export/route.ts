import { buildXlsx, XLSX_TYPE } from "@/lib/xlsx";
import { formatDate } from "@/lib/dates";
import { getCurrentMember } from "@/lib/supabase/server";
import { loadCisPayments, monthFor, summarise } from "../data";

const r2 = (n: number) => Math.round(n * 100) / 100;
const MONEY = ["Total paid (excl. VAT)", "Materials", "Labour", "Tax held back", "Paid to subcontractor"].map((header) => ({ header, kind: "money" as const }));

// The month's CIS figures as an Excel file: one sheet per subcontractor totals (for the return), one with every payment.
export async function GET(request: Request) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new Response("Not allowed", { status: 403 });
  const m = monthFor(new URL(request.url).searchParams.get("month") ?? undefined, new Date().toISOString().slice(0, 10));
  const rows = await loadCisPayments(m.start, m.end);
  const subtitle = `${me?.member?.business?.name ?? "Worksbridge"} · ${formatDate(new Date(`${m.start}T00:00:00`))} to ${formatDate(new Date(`${m.end}T00:00:00`))}`;
  const bytes = buildXlsx([
    {
      name: "Monthly return", title: "CIS monthly return", subtitle, totals: true,
      columns: [{ header: "Subcontractor" }, { header: "UTR" }, ...MONEY],
      rows: summarise(rows).map((s) => [s.name, s.utr, s.gross, s.materials, r2(s.gross - s.materials), s.deduction, r2(s.gross - s.deduction)]),
    },
    {
      name: "Payments", title: "CIS payments", subtitle, totals: true,
      columns: [{ header: "Subcontractor" }, { header: "UTR" }, { header: "Date", kind: "date" }, { header: "Invoice ref" }, ...MONEY],
      rows: rows.map((r) => [r.name, r.utr, r.date, r.reference, r.amount, r.materials, r2(r.amount - r.materials), r.deduction, r2(r.amount - r.deduction)]),
    },
  ]);
  return new Response(bytes as unknown as BodyInit, { headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="cis-${m.start}-to-${m.end}.xlsx"`, "Cache-Control": "private, no-store" } });
}
