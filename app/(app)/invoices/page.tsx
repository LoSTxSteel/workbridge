import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { Badge, Card, Stat } from "@/components/ui";
import { STATUS_TONE } from "./data";
import { toDate } from "@/components/records/display";
import { formatDate, formatPence } from "@/lib/dates";
import { billingState } from "@/lib/plans";
import { createClient, getCurrentMember } from "@/lib/supabase/server";

type Doc = { id: string; kind: string; number: string; status: string; issue_date: string; due_date: string | null; total: number; balance: number; customer: { company_name: string } | null };

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (role !== "owner" && role !== "admin") notFound();
  const k = (await searchParams).kind;
  const kind = k === "quote" || k === "credit_note" ? k : "invoice";
  const supabase = await createClient();
  const { data } = await supabase
    .from("document_totals")
    .select("id, kind, number, status, issue_date, due_date, total, balance, customer:customers(company_name)")
    .eq("kind", kind)
    .order("issue_date", { ascending: false })
    .limit(500);
  const docs = (data ?? []) as unknown as Doc[];
  const today = new Date();
  const overdue = (d: Doc) => d.kind === "invoice" && d.status === "sent" && d.due_date && toDate(d.due_date) < new Date(today.toDateString());
  const outstanding = docs.reduce((s, d) => s + Number(d.balance), 0);
  const overdueTotal = docs.filter(overdue).reduce((s, d) => s + Number(d.balance), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Quotes &amp; invoices</h1>
          <nav className="mt-2 flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium" aria-label="Quotes or invoices">
            {(["invoice", "quote", "credit_note"] as const).map((k) => (
              <Link key={k} href={`/invoices?kind=${k}`} aria-current={kind === k ? "page" : undefined} className={`rounded-md px-3 py-1.5 ${kind === k ? "bg-card text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>
                {k === "invoice" ? "Invoices" : k === "quote" ? "Quotes" : "Credit notes"}
              </Link>
            ))}
          </nav>
        </div>
        {!billingState(me!.member!.business!).hasDocuments ? (
          <Link href="/billing" className="rounded-lg bg-blue-50 px-4 py-2.5 text-sm font-medium text-brand-600">Quotes and invoices are on the Professional plan — upgrade</Link>
        ) : kind === "credit_note" ? null : (
        <Link href={`/invoices/new?kind=${kind}`} className="inline-flex items-center gap-2 rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-500">
          <Plus className="h-4 w-4" aria-hidden /> New {kind}
        </Link>
        )}
      </div>

      {kind === "invoice" && (
        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <Stat label="Outstanding" value={formatPence(outstanding)} />
          <Stat label="Overdue" value={formatPence(overdueTotal)} tone={overdueTotal ? "red" : undefined} />
        </div>
      )}

      <Card title={kind === "invoice" ? "Invoices" : kind === "quote" ? "Quotes" : "Credit notes"} subtitle={kind === "credit_note" ? `${docs.length} in total. Make one from a sent invoice.` : `${docs.length} in total`}>
        <ul className="divide-y divide-slate-100">
          {docs.map((d) => {
            const status = overdue(d) ? "overdue" : d.status;
            return (
              <li key={d.id}>
                <Link href={`/invoices/${d.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-3 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{d.number} · {d.customer?.company_name ?? "—"}</p>
                    <p className="text-xs text-slate-500">
                      {formatDate(toDate(d.issue_date))}
                      {d.due_date && ` · ${kind === "invoice" ? "due" : "valid until"} ${formatDate(toDate(d.due_date))}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">{formatPence(Number(d.total))}</p>
                    {Number(d.balance) > 0 && Number(d.balance) < Number(d.total) && <p className="text-xs text-slate-500">{formatPence(Number(d.balance))} owed</p>}
                  </div>
                  <Badge tone={STATUS_TONE[status]}>{status.charAt(0).toUpperCase() + status.slice(1)}</Badge>
                </Link>
              </li>
            );
          })}
          {docs.length === 0 && <li className="py-6 text-center text-sm text-slate-500">No {kind === "credit_note" ? "credit note" : kind}s yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
