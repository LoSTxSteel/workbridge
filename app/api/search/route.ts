import { NextResponse } from "next/server";
import { RESOURCES } from "@/lib/resources";
import { NAV } from "@/lib/nav";
import { cleanQuery, orFilter } from "@/lib/search";
import { billingState } from "@/lib/plans";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

export type Hit = { section: string; label: string; href: string; sub?: string };

// The search box. Each section is searched with the person's own database access (RLS), so it only ever finds
// what they could open anyway, and only sections their role has in the menu.
export async function GET(request: Request) {
  const q = cleanQuery(new URL(request.url).searchParams.get("q") ?? "");
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!q || !role || !business) return NextResponse.json({ hits: [] });
  const pro = billingState(business).hasDocuments;
  const allowed = (href: string) => NAV.some((n) => n.href === href && n.roles.includes(role) && (!n.pro || pro));
  const supabase = await createClient();

  const pages: Hit[] = NAV.filter((n) => allowed(n.href) && n.label.toLowerCase().includes(q.toLowerCase())).map((n) => ({ section: "Pages", label: n.label, href: n.href }));

  const sections = Object.entries(RESOURCES).filter(([key]) => allowed(`/${key}`));
  const lookups = sections.map(async ([key, r]): Promise<Hit[]> => {
    const { data } = await supabase.from(r.table).select(`id, ${r.titleField}`).or(orFilter(r.search, q)).limit(5);
    return ((data ?? []) as unknown as Record<string, unknown>[]).map((row) => ({ section: r.title, label: String(row[r.titleField] ?? "—"), href: `/${key}/${row.id}` }));
  });
  if (allowed("/invoices")) {
    lookups.push(
      (async () => {
        const { data } = await supabase.from("document_totals").select("id, kind, number, customer:customers(company_name)").ilike("number", `%${q}%`).limit(5);
        return ((data ?? []) as unknown as { id: string; kind: string; number: string; customer: { company_name: string } | null }[]).map((d) => ({
          section: "Quotes and invoices", label: d.number, sub: d.customer?.company_name, href: `/invoices/${d.id}`,
        }));
      })(),
    );
  }
  const hits = [...pages, ...(await Promise.all(lookups)).flat()].slice(0, 40);
  return NextResponse.json({ hits }, { headers: { "Cache-Control": "private, no-store" } });
}
