import { toCsv } from "@/lib/csv";
import { getCurrentMember } from "@/lib/supabase/server";
import { loadCisPayments, monthFor, summarise } from "../data";

// The month's CIS figures as a spreadsheet, per subcontractor then each payment.
export async function GET(request: Request) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") return new Response("Not allowed", { status: 403 });
  const m = monthFor(new URL(request.url).searchParams.get("month") ?? undefined, new Date().toISOString().slice(0, 10));
  const rows = await loadCisPayments(m.start, m.end);
  const csv = toCsv(
    ["Subcontractor", "UTR", "Date", "Invoice ref", "Total paid (excl. VAT)", "Materials", "Labour", "Tax held back", "Paid to subcontractor"],
    [
      ...summarise(rows).map((s) => [s.name, s.utr, `Month total ${m.start} to ${m.end}`, "", s.gross, s.materials, Math.round((s.gross - s.materials) * 100) / 100, s.deduction, Math.round((s.gross - s.deduction) * 100) / 100]),
      [],
      ...rows.map((r) => [r.name, r.utr, r.date, r.reference, r.amount, r.materials, Math.round((r.amount - r.materials) * 100) / 100, r.deduction, Math.round((r.amount - r.deduction) * 100) / 100]),
    ],
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="cis-${m.start}-to-${m.end}.csv"` } });
}
