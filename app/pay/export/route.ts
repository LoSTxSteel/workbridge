import { buildXlsx, XLSX_TYPE } from "@/lib/xlsx";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { taxYearOf, taxYearRange } from "@/lib/pay";

// One worker's pay for a tax year as Excel. The database only returns rows this person may see
// (the worker themselves, or the firm's owners, admins and managers), so anyone else gets an empty 404.
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const emp = q.get("employee") ?? "";
  const y = Number(q.get("year")) || taxYearOf(new Date().toISOString().slice(0, 10));
  if (!isUuid(emp)) return new Response("Not found", { status: 404 });
  const supabase = await createClient();
  const { error: allowed } = await supabase.rpc("bank_details_summary", { emp }); // same who-can-see check as the page
  const { data: person } = await supabase.from("employees").select("full_name").eq("id", emp).maybeSingle();
  if (allowed || !person) return new Response("Not found", { status: 404 });
  const r = taxYearRange(y);
  const { data } = await supabase.from("pay_records").select("paid_on, period, gross, tax, ni, pension, other_deductions, net, method, notes").eq("employee_id", emp).gte("paid_on", r.start).lte("paid_on", r.end).order("paid_on");
  const money = (header: string) => ({ header, kind: "money" as const });
  const bytes = buildXlsx([{
    name: `Pay ${r.label.replace("/", "-")}`, title: `${person.full_name}: pay for tax year ${r.label}`, subtitle: `6 April ${y} to 5 April ${y + 1}`, totals: true,
    columns: [{ header: "Paid on", kind: "date" as const }, { header: "Period" }, money("Gross"), money("Tax"), money("National Insurance"), money("Pension"), money("Other deductions"), money("Net"), { header: "Paid by" }, { header: "Notes" }],
    rows: (data ?? []).map((p) => [p.paid_on, p.period ?? "", Number(p.gross), Number(p.tax), Number(p.ni), Number(p.pension), Number(p.other_deductions), Number(p.net), p.method, p.notes ?? ""]),
  }]);
  const file = `pay-${person.full_name.replace(/[^\w]+/g, "-").toLowerCase()}-${r.label.replace("/", "-")}.xlsx`;
  return new Response(bytes as unknown as BodyInit, { headers: { "Content-Type": XLSX_TYPE, "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "private, no-store" } });
}
