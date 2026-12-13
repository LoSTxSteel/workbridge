"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseLines, totals } from "@/lib/money";
import { createClient, getCurrentMember } from "@/lib/supabase/server";
import { isUuid } from "@/lib/validate";
import { formatMoney } from "@/lib/dates";
import { documentPdf } from "@/lib/documentPdf";
import { documentEmailHtml, EMAIL_RE, sendEmail } from "@/lib/email";

export type DocState = { error?: string; ok?: string } | undefined;
type Kind = "quote" | "invoice";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const optDate = (v: FormDataEntryValue | null) => (DATE.test(String(v ?? "")) ? String(v) : null);

async function admin() {
  const me = await getCurrentMember();
  const role = me?.member?.role;
  const business = me?.member?.business;
  if (!business || (role !== "owner" && role !== "admin")) return null;
  return { supabase: await createClient(), businessId: business.id };
}

function fields(fd: FormData) {
  const customer_id = String(fd.get("customer_id") ?? "");
  const job_id = String(fd.get("job_id") ?? "");
  return {
    customer_id,
    job_id: isUuid(job_id) ? job_id : null,
    issue_date: optDate(fd.get("issue_date")),
    due_date: optDate(fd.get("due_date")),
    notes: String(fd.get("notes") ?? "").trim().slice(0, 2000) || null,
    reverse_charge: fd.get("reverse_charge") === "on",
  };
}

export async function createDocument(kind: Kind, _: DocState, fd: FormData): Promise<DocState> {
  const a = await admin();
  if (!a) return { error: "Only owners and admins can create quotes and invoices." };
  const f = fields(fd);
  if (!isUuid(f.customer_id)) return { error: "Please choose a customer." };
  if (!f.issue_date) return { error: "Please enter a date." };
  const parsed = parseLines(String(fd.get("lines") ?? ""));
  if ("error" in parsed) return parsed;

  const { data: doc, error } = await a.supabase.from("documents").insert({ business_id: a.businessId, kind, ...f }).select("id").single();
  if (error?.code === "42501") return { error: "Quotes and invoices are on the Professional plan. Upgrade on the Plan & billing page." };
  if (error || !doc) return { error: "Couldn't create it. Check the customer and job are still there." };
  const { error: lineError } = await a.supabase
    .from("document_lines")
    .insert(parsed.lines.map((l, i) => ({ ...l, position: i, business_id: a.businessId, document_id: doc.id })));
  if (lineError) {
    await a.supabase.from("documents").delete().eq("id", doc.id); // don't leave an empty draft behind
    return { error: "Couldn't save the line items." };
  }
  revalidatePath("/invoices");
  redirect(`/invoices/${doc.id}`);
}

export async function updateDraft(id: string, _: DocState, fd: FormData): Promise<DocState> {
  const a = await admin();
  if (!a || !isUuid(id)) return { error: "Not found." };
  const f = fields(fd);
  if (!isUuid(f.customer_id) || !f.issue_date) return { error: "Please choose a customer and a date." };
  const parsed = parseLines(String(fd.get("lines") ?? ""));
  if ("error" in parsed) return parsed;
  // Only drafts can be edited (the database also refuses line changes once sent).
  const { data, error } = await a.supabase.from("documents").update(f).eq("id", id).eq("status", "draft").select("id");
  if (error || !data?.length) return { error: "Only drafts can be edited." };
  const del = await a.supabase.from("document_lines").delete().eq("document_id", id);
  const ins = await a.supabase.from("document_lines").insert(parsed.lines.map((l, i) => ({ ...l, position: i, business_id: a.businessId, document_id: id })));
  if (del.error || ins.error) return { error: "Couldn't save the line items. Please refresh and check them." };
  revalidatePath(`/invoices/${id}`);
  return { ok: "Saved." };
}

const ALLOWED: Record<Kind, Record<string, string[]>> = {
  quote: { draft: ["sent", "void"], sent: ["accepted", "declined", "void"], accepted: ["void"], declined: ["void"], void: [] },
  invoice: { draft: ["sent", "void"], sent: ["void"], paid: [], void: [] },
};

export async function setStatus(id: string, to: string) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  const { data } = await a.supabase.from("documents").select("kind, status").eq("id", id).maybeSingle();
  if (!data || !ALLOWED[data.kind as Kind]?.[data.status as string]?.includes(to)) return;
  await a.supabase.from("documents").update({ status: to }).eq("id", id).eq("status", data.status);
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
}

export async function deleteDraft(id: string) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  await a.supabase.from("documents").delete().eq("id", id).eq("status", "draft");
  revalidatePath("/invoices");
  redirect("/invoices");
}

/** Accepted quote → a new job (value = quote total before VAT) linked back to the quote. */
export async function quoteToJob(id: string) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  const { data: q } = await a.supabase.from("documents").select("id, number, customer_id, job_id, status, kind").eq("id", id).maybeSingle();
  if (!q || q.kind !== "quote" || q.job_id) return;
  const { data: lines } = await a.supabase.from("document_lines").select("description, quantity, unit_price, vat_rate").eq("document_id", id);
  const net = totals(((lines ?? []) as { description: string; quantity: number; unit_price: number; vat_rate: number }[]).map((l) => ({ ...l, quantity: Number(l.quantity), unit_price: Number(l.unit_price), vat_rate: Number(l.vat_rate) }))).net;
  const { data: job } = await a.supabase
    .from("jobs")
    .insert({ business_id: a.businessId, name: `Job from ${q.number}`, customer_id: q.customer_id, value: net, status: "planned", description: (lines ?? []).map((l) => `• ${l.description}`).join("\n").slice(0, 5000) })
    .select("id")
    .single();
  if (!job) return;
  await a.supabase.from("documents").update({ job_id: job.id, ...(q.status === "sent" ? { status: "accepted" } : {}) }).eq("id", id);
  revalidatePath(`/invoices/${id}`);
  redirect(`/jobs/${job.id}`);
}

/** Quote → a draft invoice with the same customer, job and lines. */
export async function quoteToInvoice(id: string) {
  const a = await admin();
  if (!a || !isUuid(id)) return;
  const { data: q } = await a.supabase.from("documents").select("id, customer_id, job_id, kind, reverse_charge").eq("id", id).maybeSingle();
  const { data: biz } = await a.supabase.from("businesses").select("payment_terms_days").eq("id", a.businessId).maybeSingle();
  if (!q || q.kind !== "quote") return;
  const due = new Date(Date.now() + Number(biz?.payment_terms_days ?? 30) * 86_400_000).toISOString().slice(0, 10);
  const { data: inv } = await a.supabase.from("documents").insert({ business_id: a.businessId, kind: "invoice", customer_id: q.customer_id, job_id: q.job_id, from_quote_id: q.id, due_date: due, reverse_charge: q.reverse_charge }).select("id").single();
  if (!inv) return;
  const { data: lines } = await a.supabase.from("document_lines").select("description, quantity, unit_price, vat_rate, position").eq("document_id", id);
  await a.supabase.from("document_lines").insert((lines ?? []).map((l) => ({ ...l, business_id: a.businessId, document_id: inv.id })));
  revalidatePath("/invoices");
  redirect(`/invoices/${inv.id}`);
}

/** A payment against an invoice is also recorded in Finances as money in. */
export async function recordPayment(id: string, _: DocState, fd: FormData): Promise<DocState> {
  const a = await admin();
  if (!a || !isUuid(id)) return { error: "Not found." };
  const amount = String(fd.get("amount") ?? "").replace(/[£,\s]/g, "");
  const paidOn = optDate(fd.get("paid_on"));
  const method = String(fd.get("method") ?? "").slice(0, 50) || null;
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) return { error: "Enter the amount received, like 1250 or 1250.50." };
  if (!paidOn) return { error: "Enter the date it was received." };
  const { data: t } = await a.supabase.from("document_totals").select("kind, status, number, customer_id, job_id, balance").eq("id", id).maybeSingle();
  if (!t || t.kind !== "invoice" || t.status !== "sent") return { error: "Payments can only be recorded on sent, unpaid invoices." };
  if (Number(amount) > Number(t.balance) + 0.001) return { error: `That's more than the £${Number(t.balance).toFixed(2)} still owed.` };

  const { data: tx, error: txError } = await a.supabase
    .from("transactions")
    .insert({ business_id: a.businessId, direction: "in", amount, date: paidOn, category: "Customer payment", description: `Payment for ${t.number}`, customer_id: t.customer_id, job_id: t.job_id, status: "paid", reference: t.number, document_id: id })
    .select("id")
    .single();
  if (txError || !tx) return { error: "Couldn't record the payment." };
  const { error } = await a.supabase.from("document_payments").insert({ business_id: a.businessId, document_id: id, amount, paid_on: paidOn, method, transaction_id: tx.id });
  if (error) {
    await a.supabase.from("transactions").delete().eq("id", tx.id);
    return { error: "Couldn't record the payment." };
  }
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  return { ok: "Payment recorded and added to Finances." };
}

/** Emails the quote/invoice PDF to the customer. A draft becomes "sent" once it has gone. */
export async function emailDocument(id: string, _: DocState, fd: FormData): Promise<DocState> {
  const a = await admin();
  if (!a || !isUuid(id)) return { error: "Only owners and admins can send this." };
  const to = String(fd.get("to") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(to) || to.length > 254) return { error: "Enter one valid email address." };
  const message = String(fd.get("message") ?? "").trim().slice(0, 2000);
  const pdf = await documentPdf(a.supabase, id, a.businessId);
  if (!pdf) return { error: "Not found." };
  if (pdf.status === "void") return { error: "This has been voided, so it can't be sent." };
  const name = pdf.business.name.replace(/[\r\n"<>]/g, "").slice(0, 80) || "Worksbridge";
  const replyTo = pdf.business.email && EMAIL_RE.test(pdf.business.email) ? pdf.business.email : null;
  const sent = await sendEmail({
    from: `${name} <documents@worksbridge.co.uk>`,
    to,
    replyTo,
    subject: `${pdf.kind === "quote" ? "Quote" : "Invoice"} ${pdf.number} from ${name}`,
    html: documentEmailHtml({ business: name, kind: pdf.kind, number: pdf.number, amount: formatMoney(pdf.kind === "invoice" && pdf.status === "sent" ? pdf.balance : pdf.total), dueDate: pdf.dueDate, message, replyTo }),
    attachments: [{ filename: pdf.filename, content: pdf.bytes }],
  });
  if (sent.error) return sent;
  await a.supabase.from("documents").update({ emailed_at: new Date().toISOString(), emailed_to: to, ...(pdf.status === "draft" ? { status: "sent" } : {}) }).eq("id", id);
  revalidatePath(`/invoices/${id}`);
  revalidatePath("/invoices");
  return { ok: `Sent to ${to}.${pdf.status === "draft" ? " It's now marked as sent." : ""}` };
}
