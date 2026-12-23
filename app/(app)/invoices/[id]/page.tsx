import Link from "next/link";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { toDate } from "@/components/records/display";
import { formatDate, formatPence } from "@/lib/dates";
import { totals } from "@/lib/money";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { createCreditNote, deleteDraft, quoteToInvoice, quoteToJob, recordPayment, setStatus, updateDraft } from "../actions";
import { DocumentForm, PaymentForm } from "../DocumentForm";
import { EmailForm } from "../EmailForm";
import { emailDocument, setNoReminders } from "../emailActions";
import { REMINDER_DAYS } from "@/lib/customerEmail";
import { pickLists, STATUS_TONE } from "../data";
import { SubmitButton } from "@/components/SubmitButton";

type Line = { description: string; quantity: number; unit_price: number; vat_rate: number; is_labour?: boolean };

const button = "rounded-lg px-3 py-2 text-sm font-medium";
const primary = `${button} bg-brand-600 text-white hover:bg-brand-500`;
const secondary = `${button} border border-slate-300 text-slate-700 hover:bg-slate-50`;

export default async function DocumentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error: actionError } = await searchParams;
  const me = await getCurrentMember();
  const role = me?.member?.role;
  if (!isUuid(id) || (role !== "owner" && role !== "admin")) notFound();
  const supabase = await createClient();
  const [docQ, linesQ, payQ, totalsQ] = await Promise.all([
    supabase.from("documents").select("*, customer:customers(company_name, email), job:jobs(id, name)").eq("id", id).maybeSingle(),
    supabase.from("document_lines").select("description, quantity, unit_price, vat_rate, is_labour").eq("document_id", id).order("position"),
    supabase.from("document_payments").select("id, amount, paid_on, method").eq("document_id", id).order("paid_on"),
    supabase.from("document_totals").select("paid, balance, credited").eq("id", id).maybeSingle(),
  ]);
  const doc = docQ.data as unknown as Record<string, any> | null; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!doc) notFound();
  // The data API can't follow the invoice → quote link directly, so look the quote up separately.
  if (doc.from_quote_id) doc.from_quote = (await supabase.from("documents").select("id, number").eq("id", doc.from_quote_id).maybeSingle()).data;
  if (doc.credit_for) doc.invoice = (await supabase.from("documents").select("id, number").eq("id", doc.credit_for).maybeSingle()).data;
  const [emailsQ, bizQ] = await Promise.all([
    supabase.from("document_emails").select("kind, step, to_email, sent_at").eq("document_id", id).order("sent_at", { ascending: false }).limit(20),
    supabase.from("businesses").select("auto_reminders").eq("id", me!.member!.business!.id).maybeSingle(),
  ]);
  const emails = (emailsQ.data ?? []) as { kind: string; step: number | null; to_email: string; sent_at: string }[];
  const credits = doc.kind === "invoice"
    ? ((await supabase.from("document_totals").select("id, number, status, issue_date, amount_due").eq("credit_for", id).order("issue_date")).data ?? []) as { id: string; number: string; status: string; issue_date: string; amount_due: number }[]
    : [];
  const lines = ((linesQ.data ?? []) as unknown as Line[]).map((l) => ({ ...l, quantity: Number(l.quantity), unit_price: Number(l.unit_price), vat_rate: Number(l.vat_rate) }));
  const payments = (payQ.data ?? []) as unknown as { id: string; amount: number; paid_on: string; method: string | null }[];
  const cisRate = doc.kind !== "quote" && doc.cis_rate != null ? Number(doc.cis_rate) : null;
  const retentionRate = doc.kind !== "quote" && doc.retention_rate != null ? Number(doc.retention_rate) : null;
  const t = totals(lines, doc.reverse_charge === true, cisRate, retentionRate);
  const balance = Number(totalsQ.data?.balance ?? 0);
  const isQuote = doc.kind === "quote";
  const isCredit = doc.kind === "credit_note";
  const kindName = isQuote ? "quote" : isCredit ? "credit note" : "invoice";
  const credited = Number(totalsQ.data?.credited ?? 0);
  const overdue = doc.kind === "invoice" && doc.status === "sent" && doc.due_date && toDate(doc.due_date) < new Date(new Date().toDateString());
  const status = overdue ? "overdue" : String(doc.status);
  const draft = doc.status === "draft";

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={`/invoices?kind=${doc.kind}`} className="text-sm font-medium text-brand-600 hover:text-brand-500">← {isQuote ? "Quotes" : isCredit ? "Credit notes" : "Invoices"}</Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-3 text-2xl font-semibold text-slate-900">
            {doc.number} <Badge tone={STATUS_TONE[status]}>{isCredit && status === "sent" ? "Issued" : status.charAt(0).toUpperCase() + status.slice(1)}</Badge>
          </h1>
          <p className="text-sm text-slate-500">
            {doc.customer?.company_name}
            {doc.job && <> · <Link href={`/jobs/${doc.job.id}`} className="text-brand-600 hover:text-brand-500">{doc.job.name}</Link></>}
            {doc.from_quote && <> · from <Link href={`/invoices/${doc.from_quote.id}`} className="text-brand-600 hover:text-brand-500">{doc.from_quote.number}</Link></>}
            {doc.invoice && <> · credit for <Link href={`/invoices/${doc.invoice.id}`} className="text-brand-600 hover:text-brand-500">{doc.invoice.number}</Link></>}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/invoices/${id}/pdf`} className={`${secondary} inline-flex items-center gap-2`}><Download className="h-4 w-4" aria-hidden /> Download PDF</a>
          {draft && <form action={setStatus.bind(null, id, "sent")}><SubmitButton className={primary}>{isCredit ? "Issue credit note" : "Mark as sent"}</SubmitButton></form>}
          {doc.kind === "invoice" && (doc.status === "sent" || doc.status === "paid") && <form action={createCreditNote.bind(null, id)}><SubmitButton className={secondary}>Create credit note</SubmitButton></form>}
          {isQuote && doc.status === "sent" && <form action={setStatus.bind(null, id, "accepted")}><SubmitButton className={primary}>Accepted</SubmitButton></form>}
          {isQuote && doc.status === "sent" && <form action={setStatus.bind(null, id, "declined")}><SubmitButton className={secondary}>Declined</SubmitButton></form>}
          {isQuote && !doc.job_id && doc.status !== "void" && doc.status !== "declined" && <form action={quoteToJob.bind(null, id)}><SubmitButton className={secondary}>Create job</SubmitButton></form>}
          {isQuote && doc.status !== "void" && doc.status !== "declined" && <form action={quoteToInvoice.bind(null, id)}><SubmitButton className={secondary}>Create invoice</SubmitButton></form>}
        </div>
      </div>

      {actionError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</p>}

      {!draft && (
        <Card title={isQuote ? "Quote" : isCredit ? "Credit note" : "Invoice"} subtitle={`${formatDate(toDate(doc.issue_date))}${doc.due_date && !isCredit ? ` · ${isQuote ? "valid until" : "due"} ${formatDate(toDate(doc.due_date))}` : ""}`}>
          <table className="w-full text-sm">
            <thead className="text-left text-xs font-medium text-slate-500">
              <tr><th className="pb-2 font-medium">Description</th><th className="pb-2 text-right font-medium">Qty</th><th className="pb-2 text-right font-medium">Price</th><th className="hidden pb-2 text-right font-medium sm:table-cell">VAT</th><th className="pb-2 text-right font-medium">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lines.map((l, i) => (
                <tr key={i}>
                  <td className="py-2 pr-2 text-slate-900">{l.description}{cisRate !== null && l.is_labour && <span className="ml-2 rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Labour</span>}</td>
                  <td className="py-2 text-right text-slate-600">{l.quantity}</td>
                  <td className="py-2 text-right text-slate-600">{formatPence(l.unit_price)}</td>
                  <td className="hidden py-2 text-right text-slate-600 sm:table-cell">{l.vat_rate}%</td>
                  <td className="py-2 text-right font-medium text-slate-900">{formatPence(Math.round(l.quantity * l.unit_price * 100) / 100)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto mt-4 max-w-xs space-y-1 text-sm">
            <div className="flex justify-between text-slate-600"><dt>Subtotal</dt><dd>{formatPence(t.net)}</dd></div>
            {t.vatByRate.map((v) => <div key={v.rate} className="flex justify-between text-slate-600"><dt>{doc.reverse_charge ? "Reverse charge VAT" : "VAT"} at {v.rate}%</dt><dd>{formatPence(v.amount)}</dd></div>)}
            <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900"><dt>Total</dt><dd>{formatPence(t.total)}</dd></div>
            {cisRate !== null && <div className="flex justify-between text-slate-600"><dt>CIS deduction ({cisRate}% of {formatPence(t.labour)} labour)</dt><dd>−{formatPence(t.cisDeduction)}</dd></div>}
            {retentionRate !== null && <div className="flex justify-between text-slate-600"><dt>Retention ({retentionRate}% of {formatPence(t.net)})</dt><dd>−{formatPence(t.retention)}</dd></div>}
            {(cisRate !== null || retentionRate !== null) && <div className="flex justify-between border-t border-slate-200 pt-1 text-base font-semibold text-slate-900"><dt>{isCredit ? "Total credit" : "Amount due"}</dt><dd>{formatPence(t.amountDue)}</dd></div>}
            {credited > 0 && <div className="flex justify-between text-slate-600"><dt>Credited</dt><dd>−{formatPence(credited)}</dd></div>}
            {doc.reverse_charge && <p className="pt-1 text-xs text-slate-500">Reverse charge: customer to pay the VAT to HMRC.</p>}
            {doc.kind === "invoice" && (payments.length > 0 || credited > 0) && <div className="flex justify-between font-semibold text-slate-900"><dt>Balance due</dt><dd>{formatPence(balance)}</dd></div>}
          </dl>
          {doc.po_number && <p className="mt-4 text-sm text-slate-600">Customer PO: <span className="font-medium text-slate-900">{doc.po_number}</span></p>}
          {doc.notes && <p className="mt-4 whitespace-pre-line text-sm text-slate-600">{doc.notes}</p>}
        </Card>
      )}

      {draft && (
        <section aria-label={`Edit draft ${doc.kind}`}>
          <h2 className="mb-3 text-base font-semibold text-slate-900">Edit draft {kindName}</h2>
          {await (async () => {
            const { customers, jobs } = await pickLists();
            return (
              <DocumentForm
                action={updateDraft.bind(null, id)}
                kind={doc.kind}
                customers={customers}
                jobs={jobs}
                initial={{ customer_id: doc.customer_id, job_id: doc.job_id ?? undefined, issue_date: doc.issue_date, due_date: doc.due_date ?? undefined, notes: doc.notes ?? undefined, po_number: doc.po_number ?? undefined, reverse_charge: doc.reverse_charge === true, cis_rate: cisRate, retention_rate: retentionRate, lines: lines.map((l) => ({ description: l.description, quantity: String(l.quantity), unit_price: l.unit_price.toFixed(2), vat_rate: l.vat_rate, is_labour: !!l.is_labour })) }}
                submitLabel="Save draft"
              />
            );
          })()}
        </section>
      )}

      {!draft && doc.status !== "void" && (
        <Card title="Email to customer" subtitle={`Sent from Worksbridge as ${me!.member!.business!.name}, with the PDF attached. Replies go to your business email.`}>
          <EmailForm action={emailDocument.bind(null, id)} defaultTo={doc.customer?.email ?? ""} label={`Email ${kindName}`} />
          {doc.kind === "invoice" && doc.status === "sent" && (
            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 text-sm">
              <p className="text-slate-600">
                {!bizQ.data?.auto_reminders ? <>Automatic overdue reminders are off. <Link href="/settings#reminders" className="font-medium text-brand-600">Turn them on in Settings</Link>.</>
                  : doc.no_reminders ? "Automatic reminders are off for this invoice."
                  : `If it's not paid, reminders go to the customer ${REMINDER_DAYS.join(", ")} days after the due date.`}
              </p>
              {bizQ.data?.auto_reminders && <form action={setNoReminders.bind(null, id, !doc.no_reminders)}><SubmitButton className="font-medium text-brand-600 hover:text-brand-500">{doc.no_reminders ? "Turn reminders back on" : "No reminders for this invoice"}</SubmitButton></form>}
            </div>
          )}
          {emails.length > 0 && (
            <ul className="mt-4 space-y-1 border-t border-slate-100 pt-4 text-sm text-slate-600">
              {emails.map((e, i) => <li key={i}>{e.kind === "reminder" ? `Reminder ${e.step}` : "Emailed"} to {e.to_email} · {new Date(e.sent_at).toLocaleString("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</li>)}
            </ul>
          )}
        </Card>
      )}

      {credits.length > 0 && (
        <Card title="Credit notes" subtitle={`${formatPence(credited)} credited`}>
          <ul className="divide-y divide-slate-100 text-sm">
            {credits.map((c) => (
              <li key={c.id}><Link href={`/invoices/${c.id}`} className="flex items-center justify-between gap-3 py-2 hover:text-brand-600">
                <span className="font-medium text-slate-900">{c.number} <Badge tone={STATUS_TONE[c.status]}>{c.status === "sent" ? "Issued" : c.status.charAt(0).toUpperCase() + c.status.slice(1)}</Badge></span>
                <span className="text-slate-600">{formatDate(toDate(c.issue_date))} · {formatPence(Number(c.amount_due))}</span>
              </Link></li>
            ))}
          </ul>
        </Card>
      )}

      {doc.kind === "invoice" && (doc.status === "sent" || payments.length > 0) && (
        <Card title="Payments" subtitle={`${formatPence(Number(totalsQ.data?.paid ?? 0))} received · ${formatPence(balance)} outstanding`}>
          <ul className="mb-4 divide-y divide-slate-100 text-sm">
            {payments.map((p) => (
              <li key={p.id} className="flex justify-between py-2"><span className="text-slate-600">{formatDate(toDate(p.paid_on))}{p.method && ` · ${p.method}`}</span><span className="font-medium text-slate-900">{formatPence(Number(p.amount))}</span></li>
            ))}
            {payments.length === 0 && <li className="py-2 text-slate-500">No payments yet.</li>}
          </ul>
          {doc.status === "sent" && balance > 0 && <PaymentForm action={recordPayment.bind(null, id)} balance={balance} />}
        </Card>
      )}

      <div className="flex flex-wrap gap-4 text-sm">
        {draft && <form action={deleteDraft.bind(null, id)}><SubmitButton className="text-red-600 hover:text-red-700">Delete draft</SubmitButton></form>}
        {!draft && doc.status !== "void" && doc.status !== "paid" && <form action={setStatus.bind(null, id, "void")}><SubmitButton className="text-red-600 hover:text-red-700">Void this {kindName}</SubmitButton></form>}
      </div>
    </div>
  );
}
