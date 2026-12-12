import { cisMonth } from "@/lib/cis";
import { createClient } from "@/lib/supabase/server";

export type CisRow = { id: string; date: string; amount: number; materials: number; deduction: number; reference: string | null; name: string; utr: string | null; employeeId: string | null };

/** The CIS month containing `key` (YYYY-MM of the month it ends in, e.g. 2027-01 = 6 Dec to 5 Jan), or the current one. */
export function monthFor(key: string | undefined, today: string) {
  return /^\d{4}-\d{2}$/.test(key ?? "") ? cisMonth(`${key}-05`) : cisMonth(today);
}

export async function loadCisPayments(start: string, end: string): Promise<CisRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("transactions")
    .select("id, date, amount, cis_materials, cis_deduction, reference, employee_id, supplier, employee:employees!transactions_employee_fk(full_name, utr)")
    .not("cis_deduction", "is", null)
    .gte("date", start)
    .lte("date", end)
    .order("date");
  return ((data ?? []) as unknown as { id: string; date: string; amount: number; cis_materials: number; cis_deduction: number; reference: string | null; employee_id: string | null; supplier: string | null; employee: { full_name: string; utr: string | null } | null }[]).map((r) => ({
    id: r.id, date: r.date, amount: Number(r.amount), materials: Number(r.cis_materials), deduction: Number(r.cis_deduction), reference: r.reference,
    name: r.employee?.full_name ?? r.supplier ?? "Removed subcontractor", utr: r.employee?.utr ?? null, employeeId: r.employee_id,
  }));
}

/** One line per subcontractor: what goes on the monthly CIS return. */
export function summarise(rows: CisRow[]) {
  const by = new Map<string, { name: string; utr: string | null; gross: number; materials: number; deduction: number }>();
  for (const r of rows) {
    const k = r.employeeId ?? r.name;
    const s = by.get(k) ?? { name: r.name, utr: r.utr, gross: 0, materials: 0, deduction: 0 };
    s.gross = Math.round((s.gross + r.amount) * 100) / 100;
    s.materials = Math.round((s.materials + r.materials) * 100) / 100;
    s.deduction = Math.round((s.deduction + r.deduction) * 100) / 100;
    by.set(k, s);
  }
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name));
}
